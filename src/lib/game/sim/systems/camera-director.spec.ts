import { describe, expect, it } from "vitest";
import { findDirector } from "../interest/director.js";
import { makeEntity, makeGameRuntime } from "../../testing.js";
import type { Entity, Interest } from "../types.js";
import { createCameraDirectorSystem } from "./camera-director.js";
import { createWalkSystem } from "./walk.js";

function interestEntity(group: string, x: number, since = 0): Entity {
	const interest: Interest = { group, base: 0.5, since, reactions: 0 };
	return makeEntity({ position: { x, y: 0 }, interest });
}

describe("camera director system", () => {
	it("keeps the director out of the walk query", () => {
		const ctx = makeGameRuntime([interestEntity("work:mine", 100)]);
		const system = createCameraDirectorSystem(ctx);
		const walk = createWalkSystem(ctx);

		system(0);
		const director = findDirector(ctx.world)!;
		walk(1);

		expect(Object.keys(director)).toEqual(["director"]);
	});

	it("creates the director entity and focuses the first cluster", () => {
		const entity = interestEntity("work:mine", 100);
		const ctx = makeGameRuntime([entity]);
		const system = createCameraDirectorSystem(ctx);

		system(0);

		const director = findDirector(ctx.world);
		expect(director?.director.focusEntity).toBe(entity);
		expect(director?.director.generation).toBeGreaterThan(0);
	});

	it("treats director timings as seconds when the clock reports milliseconds", () => {
		let ms = 0;
		const first = interestEntity("work:chop", 0);
		const second = interestEntity("work:chop", 500);
		const ctx = makeGameRuntime([first, second], { nowMs: () => ms });
		const system = createCameraDirectorSystem(ctx);
		const directorState = () => findDirector(ctx.world)!.director;

		system(0.016);
		expect(directorState().focusEntity).toBeDefined();
		const initial = directorState().generation;

		for (let frame = 0; frame < 10; frame++) {
			ms += 16;
			system(0.016);
		}
		expect(directorState().generation).toBe(initial);

		ms += ctx.settings.camera.slot * 1000;
		system(0.016);
		expect(directorState().generation).toBeGreaterThan(initial);
	});

	it("rotates between clusters without repeating the last two", () => {
		let now = 0;
		const first = interestEntity("work:chop", 0);
		const second = interestEntity("work:chop", 500);
		const third = interestEntity("work:chop", 1000);
		const ctx = makeGameRuntime([first, second, third], {
			nowMs: () => now * 1000,
			nowSec: () => now,
			rng: () => 0.5,
		});
		const system = createCameraDirectorSystem(ctx);

		system(0);
		const selected = () => findDirector(ctx.world)!.director.focusEntity;
		const initial = findDirector(ctx.world)!.director.generation;
		const a = selected();
		const slot = ctx.settings.camera.slot;
		now = slot;
		system(0);
		const b = selected();
		now = slot * 2;
		system(0);
		const c = selected();

		expect(b).not.toBe(a);
		expect(c).not.toBe(b);
		expect(c).not.toBe(a);
		expect(findDirector(ctx.world)!.director.generation).toBeGreaterThan(
			initial,
		);
	});
});
