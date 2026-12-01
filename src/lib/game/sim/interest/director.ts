import type { World } from "miniplex";
import type { ClockPort, WorldPort } from "../../runtime/ports.js";
import type { Director, DirectorEntity, Entity } from "../types.js";

export function createDirectorState(now: number): Director {
	return { switchedAt: now, slotAt: now, history: [], generation: 0 };
}

export function findDirector(world: World<Entity>): DirectorEntity | undefined {
	for (const entity of world.with("director")) return entity;
	return undefined;
}

export function ensureDirector(ctx: WorldPort & ClockPort): DirectorEntity {
	const existing = findDirector(ctx.world);
	if (existing) return existing;

	return ctx.world.add({
		director: createDirectorState(ctx.clock.nowSec()),
	});
}
