import type { World } from "miniplex";
import type { GameContext } from "../context.js";
import type { Director, Entity } from "../types.js";

export type DirectorEntity = Entity & { director: Director };

export function createDirectorState(now: number): Director {
	return { switchedAt: now, slotAt: now, history: [], generation: 0 };
}

export function findDirector(world: World<Entity>): DirectorEntity | undefined {
	for (const entity of world.with("director")) return entity;
	return undefined;
}

export function ensureDirector(ctx: GameContext): DirectorEntity {
	const existing = findDirector(ctx.world);
	if (existing) return existing;

	const entity: DirectorEntity = {
		position: { x: 0, y: 0 },
		size: { width: 0, height: 0 },
		scale: 1,
		walker: { direction: 1, heading: 0, speed: 0, timer: 0 },
		director: createDirectorState(ctx.now()),
	};
	ctx.world.add(entity);
	return entity;
}
