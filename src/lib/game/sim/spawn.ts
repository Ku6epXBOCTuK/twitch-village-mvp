import type { AnimalKind } from "./animals.js";
import {
	WALK_EDGE_MARGIN,
	WALK_MAX_SPEED,
	WALK_MAX_TURN_TIME,
	WALK_MIN_SPEED,
} from "./config.js";
import {
	animalBody,
	type BodyShape,
	viewerBody,
	walkExtent,
} from "./geometry.js";
import { createInventory } from "./inventory.js";
import type {
	RngPort,
	SettingsPort,
	ViewportPort,
	WorldPort,
} from "../runtime/ports.js";
import type {
	BodyEntity,
	Entity,
	Viewer,
	ViewerEntity,
	Walker,
} from "./types.js";
import { visibleBounds } from "./viewport.js";

type SpawnPort = WorldPort & RngPort & ViewportPort & SettingsPort;

function randomWalkStart(ctx: SpawnPort, extent: number) {
	const bounds = visibleBounds(ctx.viewport.layout.content);
	const minX = bounds.minX + extent / 2 + WALK_EDGE_MARGIN;
	const minY = bounds.minY + extent / 2 + WALK_EDGE_MARGIN;
	return {
		x: minX + ctx.rng.next() * Math.max(1, bounds.maxX - minX * 2),
		y: minY + ctx.rng.next() * Math.max(1, bounds.maxY - minY * 2),
		heading: ctx.rng.next() * Math.PI * 2,
	};
}

function makeWalker(ctx: SpawnPort, heading: number): Walker {
	return {
		direction: Math.cos(heading) < 0 ? -1 : 1,
		heading,
		speed: WALK_MIN_SPEED + ctx.rng.next() * (WALK_MAX_SPEED - WALK_MIN_SPEED),
		timer: ctx.rng.next() * WALK_MAX_TURN_TIME,
	};
}

type BodyAspects = Partial<
	Omit<Entity, "position" | "size" | "scale" | "walker">
>;

function spawnWalker(
	ctx: SpawnPort,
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
	ctx: SpawnPort,
	viewer: Viewer,
): BodyEntity & ViewerEntity {
	return spawnWalker(ctx, viewerBody(ctx.settings.viewerScale), {
		viewer,
		inventory: createInventory(),
	}) as BodyEntity & ViewerEntity;
}

export function spawnAnimal(ctx: SpawnPort, animal: AnimalKind): BodyEntity {
	return spawnWalker(ctx, animalBody(animal), { animal });
}
