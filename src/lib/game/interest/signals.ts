import type { World } from "miniplex";
import { WORK_INTEREST } from "../config.js";
import type { PlayerAction } from "../player.js";
import type { Entity, Interest } from "../types.js";
import { activePhaseOf } from "../work/recipes.js";
import { MAX_CHAT_REACTIONS } from "./model.js";

export function workInterest(
	action: PlayerAction | "idle",
	now: number,
): Interest {
	return {
		group: `work:${action}`,
		base: WORK_INTEREST[action],
		since: now,
		reactions: 0,
	};
}

export function currentWorkInterest(
	entity: Entity,
	now: number,
): Interest | undefined {
	if (!entity.worker) return undefined;
	const phase = activePhaseOf(entity.worker);
	if (entity.worker.state !== "working" || !phase || phase.action === "idle") {
		return undefined;
	}
	return workInterest(phase.action, now);
}

export function reactToViewer(
	world: World<Entity>,
	entity: Entity,
	now: number,
): void {
	const desired = currentWorkInterest(entity, now);
	if (!desired) return;

	const current = entity.interest;
	if (!current || current.group !== desired.group) {
		world.update(entity, "interest", { ...desired, reactions: 1 });
		return;
	}
	current.reactions = Math.min(MAX_CHAT_REACTIONS, current.reactions + 1);
}
