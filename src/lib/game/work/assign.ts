import { WORK_WALK_SPEED } from "../config.js";
import type { GameRuntime } from "../context.js";
import type { ViewerEntity, WorkKind } from "../types.js";
import { JOB_RECIPES } from "./recipes.js";

export function assignWorker(
	ctx: GameRuntime,
	entity: ViewerEntity,
	kind: WorkKind,
): void {
	if (!entity.position || !entity.walker) return;
	const speed = entity.worker?.speed ?? entity.walker.speed;
	entity.walker.speed = WORK_WALK_SPEED;
	entity.walker.target = undefined;
	ctx.world.update(entity, "worker", {
		kind,
		action: JOB_RECIPES[kind].phases[0].action,
		phaseIndex: 0,
		state: "walking",
		target: undefined,
		targetRef: undefined,
		pointIndex: 0,
		carrying: {},
		subroutine: undefined,
		timer: 0,
		speed,
	});
}

export function cancelWorker(ctx: GameRuntime, entity: ViewerEntity): void {
	if (!entity.worker) return;
	const speed = entity.worker.speed;
	if (entity.walker) {
		entity.walker.speed = speed;
		entity.walker.target = undefined;
	}
	ctx.world.removeComponent(entity, "worker");
}
