import { describe, expect, it } from "vitest";
import { reactToViewer } from "../interest/signals.js";
import { makeEntity, makeGameContext } from "../testing.js";
import type { Entity, Worker } from "../types.js";
import { createInterestSystem } from "./interest.js";

function workerEntity(state: Worker["state"]): Entity {
	return makeEntity({
		position: { x: 100, y: 100 },
		worker: {
			kind: "chop",
			action: "chop",
			phaseIndex: 0,
			state,
			target: undefined,
			targetRef: undefined,
			pointIndex: 0,
			carrying: {},
			timer: 0,
			speed: 90,
		},
	});
}

describe("interest source system", () => {
	it("adds interest only while the viewer is working", () => {
		const entity = workerEntity("working");
		const ctx = makeGameContext([entity]);
		const system = createInterestSystem(ctx);

		system(0.016);
		expect(entity.interest?.group).toBe("work:chop");

		entity.worker!.state = "walking";
		system(0.016);
		expect(entity.interest).toBeUndefined();
	});

	it("decays chat reactions over time", () => {
		let now = 0;
		const entity = workerEntity("working");
		const ctx = makeGameContext([entity], { now: () => now });
		const system = createInterestSystem(ctx);

		reactToViewer(ctx.world, entity, now);
		expect(entity.interest?.reactions).toBe(1);

		now = 10;
		system(10);
		expect(entity.interest?.reactions).toBeCloseTo(Math.exp(-1), 3);
	});

	it("ignores reactions from viewers without an active action", () => {
		const entity = workerEntity("walking");
		const ctx = makeGameContext([entity]);

		reactToViewer(ctx.world, entity, 0);
		expect(entity.interest).toBeUndefined();
	});
});
