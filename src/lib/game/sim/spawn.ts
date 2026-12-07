import type { AnimalKind } from "./animals.js";
import {
	MAP_HEIGHT_PX,
	MAP_WIDTH_PX,
	SPAWN_RADIUS,
	WALK_EDGE_MARGIN,
	WALK_MAX_SPEED,
	WALK_MAX_TURN_TIME,
	WALK_MIN_SPEED,
} from "./config.js";
import type { LevelPort, RngPort, SettingsPort, WorldPort } from "./context.js";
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

type SpawnPort = WorldPort & RngPort & SettingsPort & LevelPort;

function randomWalkStart(ctx: SpawnPort, extent: number) {
	const home = ctx.level.restSources[0]?.position;
	if (!home) throw new Error("No rest source available");
	const angle = ctx.rng.next() * Math.PI * 2;
	const radius = SPAWN_RADIUS * Math.sqrt(ctx.rng.next());
	const margin = extent / 2 + WALK_EDGE_MARGIN;
	const x = Math.min(
		Math.max(home.x + Math.cos(angle) * radius, margin),
		MAP_WIDTH_PX - margin,
	);
	const y = Math.min(
		Math.max(home.y + Math.sin(angle) * radius, margin),
		MAP_HEIGHT_PX - margin,
	);
	return { x, y, heading: ctx.rng.next() * Math.PI * 2 };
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
