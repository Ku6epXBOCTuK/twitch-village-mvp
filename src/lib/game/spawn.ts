import type { AnimalKind } from "./animals.js";
import {
	WALK_EDGE_MARGIN,
	WALK_MAX_SPEED,
	WALK_MAX_TURN_TIME,
	WALK_MIN_SPEED,
} from "./config.js";
import type { GameContext } from "./context.js";
import {
	animalBody,
	type BodyShape,
	viewerBody,
	walkExtent,
} from "./geometry.js";
import { createInventory } from "./inventory.js";
import type {
	BodyEntity,
	Entity,
	Viewer,
	ViewerEntity,
	Walker,
} from "./types.js";
import { visibleBounds } from "./viewport.js";

function randomWalkStart(ctx: GameContext, extent: number) {
	const bounds = visibleBounds(ctx.layout.content);
	const minX = bounds.minX + extent / 2 + WALK_EDGE_MARGIN;
	const minY = bounds.minY + extent / 2 + WALK_EDGE_MARGIN;
	return {
		x: minX + ctx.rng() * Math.max(1, bounds.maxX - minX * 2),
		y: minY + ctx.rng() * Math.max(1, bounds.maxY - minY * 2),
		heading: ctx.rng() * Math.PI * 2,
	};
}

function makeWalker(ctx: GameContext, heading: number): Walker {
	return {
		direction: Math.cos(heading) < 0 ? -1 : 1,
		heading,
		speed: WALK_MIN_SPEED + ctx.rng() * (WALK_MAX_SPEED - WALK_MIN_SPEED),
		timer: ctx.rng() * WALK_MAX_TURN_TIME,
	};
}

type BodyAspects = Partial<
	Omit<Entity, "position" | "size" | "scale" | "walker">
>;

function spawnWalker(
	ctx: GameContext,
	body: BodyShape,
	aspects: BodyAspects,
): BodyEntity {
	const { x, y, heading } = randomWalkStart(ctx, walkExtent(body));
	return ctx.world.add({
		position: { x, y },
		size: body.size,
		scale: body.scale,
		walker: makeWalker(ctx, heading),
		...aspects,
	});
}

export function spawnViewer(
	ctx: GameContext,
	viewer: Viewer,
): BodyEntity & ViewerEntity {
	return spawnWalker(ctx, viewerBody(ctx.settings.viewerScale), {
		viewer,
		inventory: createInventory(),
	}) as BodyEntity & ViewerEntity;
}

export function spawnAnimal(ctx: GameContext, animal: AnimalKind): BodyEntity {
	return spawnWalker(ctx, animalBody(animal), { animal });
}
