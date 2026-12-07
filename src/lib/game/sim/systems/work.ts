import type { With } from "miniplex";
import { PLACE_SPECS } from "#lib/domain/catalog.js";
import { workCatalog } from "#lib/domain/work.js";
import { WORK_ARRIVE_DISTANCE } from "../config.js";
import type { LevelPort, WorldPort } from "../context.js";
import { applyExchange } from "../inventory.js";
import type { Entity, JobRecipe, WorkCatalog, Worker } from "../types.js";
import { activePhaseOf } from "../work/active-phase.js";
import {
	exchangePhases,
	exchangeTarget,
	findProducer,
	firstMissingExchange,
} from "../work/exchange.js";
import { enterSubroutine } from "../work/subroutine.js";
import { resolvePlaceTarget } from "../work/targets.js";
import type { SystemFactory } from "./types.js";

type WorkingEntity = With<Entity, "position" | "scale" | "walker">;

type WorkSystemPort = WorldPort &
	LevelPort & {
		readonly works?: WorkCatalog;
	};

function isFinalPhase(worker: Worker, recipe: JobRecipe): boolean {
	const sub = worker.subroutine;
	if (sub) return sub.index + 1 >= sub.phases.length;
	return worker.phaseIndex + 1 >= recipe.phases.length;
}

function settle(
	entity: WorkingEntity,
	worker: Worker,
	recipe: JobRecipe,
): void {
	if (!entity.inventory || !worker.targetRef) return;
	if (!isFinalPhase(worker, recipe)) return;
	applyExchange(entity.inventory, PLACE_SPECS[worker.targetRef.kind]);
}

function advance(ctx: WorkSystemPort, worker: Worker, recipe: JobRecipe): void {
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
	if (recipe.nextPlace) {
		const points = ctx.level.placePoints[recipe.nextPlace];
		const current = worker.pointIndices[recipe.nextPlace] ?? 0;
		worker.pointIndices[recipe.nextPlace] = (current + 1) % points.length;
	}
}

function ensureInputs(
	ctx: WorkSystemPort,
	entity: WorkingEntity,
	worker: Worker,
	phase: ReturnType<typeof activePhaseOf>,
): void {
	if (worker.subroutine || !entity.inventory || !phase) return;
	const missing = firstMissingExchange(
		entity.inventory,
		PLACE_SPECS[phase.target],
	);
	if (!missing) return;
	const producer = findProducer(ctx, entity, missing);
	if (!producer) return;
	enterSubroutine(
		worker,
		exchangePhases(producer),
		worker.phaseIndex,
		exchangeTarget(producer),
	);
}

function beginPhase(
	ctx: WorkSystemPort,
	entity: WorkingEntity,
	worker: Worker,
	works: WorkCatalog,
): void {
	let phase = activePhaseOf(worker, works);
	if (!phase || !entity.position || !entity.walker) return;

	ensureInputs(ctx, entity, worker, phase);
	phase = activePhaseOf(worker, works);
	if (!phase) return;

	worker.action = phase.action;
	const target = resolvePlaceTarget(ctx, entity, worker, phase);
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
	const works = ctx.works ?? workCatalog;

	return (dt) => {
		for (const entity of workers) {
			const worker = entity.worker;
			if (!worker || !entity.position || !entity.walker) continue;
			const recipe = works[worker.kind];
			const phase = activePhaseOf(worker, works);
			if (!phase) continue;

			if (worker.state === "walking") {
				if (!worker.target) {
					beginPhase(ctx, entity, worker, works);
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

			settle(entity, worker, recipe);
			advance(ctx, worker, recipe);
			beginPhase(ctx, entity, worker, works);
		}
	};
};
