import { describe, expect, it } from "vitest";
import { ANIMAL_FRAMES } from "#lib/assets/sheets.js";
import { makeEntity, makeGameRuntime } from "../../testing.js";
import {
	MAP_HEIGHT_PX,
	MAP_WIDTH_PX,
	VIEWER_WIDTH,
	WALK_EDGE_MARGIN,
} from "../config.js";
import { DEFAULT_CAMPFIRE_POSITION } from "../level.js";
import { spawnAnimal } from "../spawn.js";
import type { Entity } from "../types.js";
import { createWalkSystem } from "./walk.js";

function walkerEntity(overrides: Partial<Entity> = {}): Entity {
	return makeEntity({
		viewer: {
			userId: "u1",
			user: "alice",
			login: "alice",
			lastSeen: 0,
		},
		position: { x: MAP_WIDTH_PX / 2, y: MAP_HEIGHT_PX / 2 },
		size: { width: VIEWER_WIDTH, height: VIEWER_WIDTH },
		walker: {
			direction: 1,
			heading: Math.PI / 2,
			speed: 60,
			timer: 10,
		},
		...overrides,
	});
}

describe("walk system", () => {
	it("walks straight to a target and faces it", () => {
		const startX = MAP_WIDTH_PX / 2;
		const startY = MAP_HEIGHT_PX / 2;
		const entity = walkerEntity({
			position: { x: startX, y: startY },
			walker: {
				direction: 1,
				heading: 0,
				speed: 60,
				timer: 10,
				target: { x: startX + 30, y: startY },
			},
		});
		const system = createWalkSystem(makeGameRuntime([entity]));

		system(0.5);

		expect(entity.position?.x).toBeCloseTo(startX + 30);
		expect(entity.position?.y).toBeCloseTo(startY);
		expect(entity.walker?.direction).toBe(1);
	});

	it("does not move a viewer that is chopping", () => {
		const entity = walkerEntity({
			worker: {
				kind: "chop",
				action: "chop",
				phaseIndex: 0,
				state: "working",
				timer: 1,
				speed: 60,
				pointIndex: 0,
				carrying: { items: {} },
				stamina: 5,
			},
		});
		const system = createWalkSystem(makeGameRuntime([entity]));
		const startX = entity.position?.x ?? 0;
		const startY = entity.position?.y ?? 0;

		system(0.5);

		expect(entity.position?.x).toBe(startX);
		expect(entity.position?.y).toBe(startY);
	});

	it("moves a viewer across both axes of the map", () => {
		const entity = walkerEntity();
		const system = createWalkSystem(makeGameRuntime([entity]));
		const startX = entity.position?.x ?? 0;
		const startY = entity.position?.y ?? 0;

		system(0.5);

		expect(entity.position?.x).toBeCloseTo(startX);
		expect(entity.position?.y).toBeCloseTo(startY + 30);
	});

	it("keeps a viewer inside the map and turns at the edge", () => {
		const maxX = MAP_WIDTH_PX - VIEWER_WIDTH / 2 - WALK_EDGE_MARGIN;
		const entity = walkerEntity({
			position: { x: maxX - 1, y: MAP_HEIGHT_PX / 2 },
			walker: {
				direction: 1,
				heading: 0,
				speed: 60,
				timer: 10,
			},
		});
		const system = createWalkSystem(makeGameRuntime([entity]));

		system(1);

		expect(entity.position?.x).toBe(maxX);
		expect(entity.walker?.direction).toBe(-1);
		expect(entity.walker?.heading).toBeCloseTo(Math.PI);
	});

	it("keeps an animal inside the map using its own size", () => {
		const ctx = makeGameRuntime([], { settings: { viewerScale: 3 } });
		const animal = spawnAnimal(ctx, "chicken");
		const maxX = MAP_WIDTH_PX - ANIMAL_FRAMES.size / 2 - WALK_EDGE_MARGIN;
		animal.position = { x: maxX - 1, y: MAP_HEIGHT_PX / 2 };
		animal.walker = { direction: 1, heading: 0, speed: 60, timer: 10 };

		createWalkSystem(ctx)(1);

		expect(animal.position.x).toBeCloseTo(maxX);
	});

	it("heads toward campfire when far away on turn", () => {
		const entity = walkerEntity({
			position: {
				x: DEFAULT_CAMPFIRE_POSITION.x + 1200,
				y: DEFAULT_CAMPFIRE_POSITION.y,
			},
			walker: {
				direction: 1,
				heading: 0,
				speed: 60,
				timer: 0,
			},
		});
		const system = createWalkSystem(makeGameRuntime([entity]));
		const beforeDist = Math.hypot(
			(entity.position?.x ?? 0) - DEFAULT_CAMPFIRE_POSITION.x,
			(entity.position?.y ?? 0) - DEFAULT_CAMPFIRE_POSITION.y,
		);

		system(0.1);

		const afterDist = Math.hypot(
			(entity.position?.x ?? 0) - DEFAULT_CAMPFIRE_POSITION.x,
			(entity.position?.y ?? 0) - DEFAULT_CAMPFIRE_POSITION.y,
		);
		expect(afterDist).toBeLessThan(beforeDist);
	});

	it("can wander away from campfire when near it on turn", () => {
		const entity = walkerEntity({
			position: {
				x: DEFAULT_CAMPFIRE_POSITION.x,
				y: DEFAULT_CAMPFIRE_POSITION.y,
			},
			walker: {
				direction: 1,
				heading: 0,
				speed: 60,
				timer: 0,
			},
		});
		const system = createWalkSystem(makeGameRuntime([entity]));

		system(0.1);

		const afterDist = Math.hypot(
			(entity.position?.x ?? 0) - DEFAULT_CAMPFIRE_POSITION.x,
			(entity.position?.y ?? 0) - DEFAULT_CAMPFIRE_POSITION.y,
		);
		expect(afterDist).toBeGreaterThan(0);
	});
});
