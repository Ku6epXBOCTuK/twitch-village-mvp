import type { With } from "miniplex";
import type { LevelPort, WorldPort } from "../../runtime/ports.js";
import { WORK_ARRIVE_DISTANCE, WORK_POINT_GROUPS } from "../config.js";
import { applyInventoryEffect, canApplyInventoryEffect } from "../inventory.js";
import type {
	Entity,
	JobRecipe,
	Worker,
	WorkPhase,
	WorkPointKind,
} from "../types.js";
import {
	acquisitionPhases,
	acquisitionTarget,
	firstMissingInput,
	resolveAcquisition,
} from "../work/acquisition.js";
import { activePhaseOf, JOB_RECIPES } from "../work/recipes.js";
import { resolveWorkTarget } from "../work/targets.js";
import type { SystemFactory } from "./types.js";

const nextPointKind: Partial<Record<JobRecipe["nextTarget"], WorkPointKind>> = {
	nextBed: "bed",
	nextQuarry: "quarry",
	nextFishingSpot: "fishing_spot",
};

type WorkingEntity = With<Entity, "position" | "scale" | "walker">;

function applyEffects(entity: Entity, worker: Worker, phase: WorkPhase) {
	if (
		phase.inventoryEffect &&
		entity.inventory &&
		!canApplyInventoryEffect(entity.inventory, phase.inventoryEffect)
	) {
		return;
	}
	if (
		phase.carryingEffect &&
		!canApplyInventoryEffect(worker.carrying, phase.carryingEffect)
	) {
		return;
	}
	if (phase.inventoryEffect && entity.inventory) {
		applyInventoryEffect(entity.inventory, phase.inventoryEffect);
	}
	if (phase.carryingEffect) {
		applyInventoryEffect(worker.carrying, phase.carryingEffect);
	}
}

function advance(worker: Worker, recipe: JobRecipe) {
	const sub = worker.subroutine;
	if (sub) {
		if (sub.index + 1 < sub.phases.length) {
			sub.index++;
			return;
		}
		worker.subroutine = undefined;
		worker.targetRef = undefined;
		worker.phaseIndex = sub.resume;
		return;
	}
	if (worker.phaseIndex + 1 < recipe.phases.length) {
		worker.phaseIndex++;
		return;
	}
	worker.phaseIndex = 0;
	worker.targetRef = undefined;
	const pointKind = nextPointKind[recipe.nextTarget];
	if (pointKind) {
		worker.pointIndex =
			(worker.pointIndex + 1) % WORK_POINT_GROUPS[pointKind].length;
	}
}

type WorkSystemPort = WorldPort & LevelPort;

function beginPhase(
	ctx: WorkSystemPort,
	entity: WorkingEntity,
	worker: Worker,
) {
	const phase = activePhaseOf(worker);
	if (!phase || !entity.position || !entity.walker) return;

	if (
		phase.carryingEffect &&
		!canApplyInventoryEffect(worker.carrying, phase.carryingEffect)
	) {
		const missing = firstMissingInput(worker, phase.carryingEffect);
		if (missing) {
			const candidate = resolveAcquisition(ctx, entity, missing);
			if (!candidate) {
				throw new Error(`No acquisition source for resource "${missing}"`);
			}
			const target = acquisitionTarget(candidate);
			worker.targetRef = target;
			worker.subroutine = {
				phases: acquisitionPhases(candidate),
				index: 0,
				resume: worker.phaseIndex,
				targetRef: target,
			};
		}
	}

	const active = activePhaseOf(worker);
	if (!active) return;
	worker.action = active.action;
	const target = resolveWorkTarget(ctx, entity, worker, active);
	worker.target = target?.position;
	worker.state = "walking";
	worker.timer = 0;
	entity.walker.target = worker.target;
	if (target) {
		const from = target.facing ? target.position : entity.position;
		const to = target.facing ?? target.position;
		entity.walker.direction = to.x < from.x ? -1 : 1;
	}
}

export const createWorkSystem: SystemFactory<WorkSystemPort> = (ctx) => {
	const workers = ctx.world.with("worker", "position", "scale", "walker");

	return (dt) => {
		for (const entity of workers) {
			const worker = entity.worker;
			if (!worker || !entity.position || !entity.walker) continue;
			const recipe = JOB_RECIPES[worker.kind];
			const phase = activePhaseOf(worker);
			if (!phase) continue;

			if (worker.state === "walking") {
				if (!worker.target) {
					beginPhase(ctx, entity, worker);
					continue;
				}
				const distance = Math.hypot(
					worker.target.x - entity.position.x,
					worker.target.y - entity.position.y,
				);
				if (distance > WORK_ARRIVE_DISTANCE) continue;
				worker.state = "working";
				worker.timer = phase.duration;
				entity.walker.target = undefined;
				continue;
			}

			worker.timer -= dt;
			if (worker.timer > 0) continue;

			applyEffects(entity, worker, phase);
			advance(worker, recipe);
			beginPhase(ctx, entity, worker);
		}
	};
};
