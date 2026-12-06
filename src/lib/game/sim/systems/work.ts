import type { With } from "miniplex";
import type { LevelPort, WorldPort } from "../../runtime/ports.js";
import {
	WORK_ACQUISITION_REST_DURATION,
	WORK_ARRIVE_DISTANCE,
	WORKER_MAX_STAMINA,
} from "../config.js";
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
import { resolveRestSource, restPhases, restTarget } from "../work/rest.js";
import { enterSubroutine } from "../work/subroutine.js";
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
	if (phase.staminaEffect?.restore === "full") {
		worker.stamina = WORKER_MAX_STAMINA;
	}
}

function advance(ctx: WorkSystemPort, worker: Worker, recipe: JobRecipe) {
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
			(worker.pointIndex + 1) % ctx.level.workPoints[pointKind].length;
	}
	worker.stamina = Math.max(0, worker.stamina - (recipe.staminaCost ?? 1));
}

type WorkSystemPort = WorldPort & LevelPort;

function ensureStamina(
	ctx: WorkSystemPort,
	entity: WorkingEntity,
	worker: Worker,
	recipe: JobRecipe,
): void {
	if (worker.subroutine || worker.phaseIndex !== 0) return;
	const cost = recipe.staminaCost ?? 1;
	if (worker.stamina >= cost) return;
	const source = resolveRestSource(ctx, entity);
	if (!source) throw new Error("No rest source available");
	enterSubroutine(worker, restPhases(source), 0, restTarget(source));
}

function ensureAcquisition(
	ctx: WorkSystemPort,
	entity: WorkingEntity,
	worker: Worker,
	phase: WorkPhase,
): void {
	if (worker.subroutine) return;
	if (
		!phase.carryingEffect ||
		canApplyInventoryEffect(worker.carrying, phase.carryingEffect)
	) {
		return;
	}
	const missing = firstMissingInput(worker, phase.carryingEffect);
	if (!missing) return;
	const candidate = resolveAcquisition(ctx, entity, missing);
	if (!candidate) {
		const source = resolveRestSource(ctx, entity);
		if (!source) throw new Error("No rest source available");
		enterSubroutine(
			worker,
			restPhases(source, WORK_ACQUISITION_REST_DURATION),
			worker.phaseIndex,
			restTarget(source),
		);
		return;
	}
	enterSubroutine(
		worker,
		acquisitionPhases(candidate),
		worker.phaseIndex,
		acquisitionTarget(candidate),
	);
}

function beginPhase(
	ctx: WorkSystemPort,
	entity: WorkingEntity,
	worker: Worker,
) {
	const recipe = JOB_RECIPES[worker.kind];
	ensureStamina(ctx, entity, worker, recipe);

	let phase = activePhaseOf(worker);
	if (!phase || !entity.position || !entity.walker) return;

	ensureAcquisition(ctx, entity, worker, phase);
	phase = activePhaseOf(worker);
	if (!phase) return;

	worker.action = phase.action;
	const target = resolveWorkTarget(ctx, entity, worker, phase);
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
			advance(ctx, worker, recipe);
			beginPhase(ctx, entity, worker);
		}
	};
};
