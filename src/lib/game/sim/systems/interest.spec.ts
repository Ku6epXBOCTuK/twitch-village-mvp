import { describe, expect, it } from "vitest";
import { makeEntity, makeGameRuntime } from "../../testing.js";
import { reactToViewer } from "../interest/signals.js";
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
			carrying: { items: {} },
			stamina: 5,
			timer: 0,
			speed: 90,
		},
	});
}

describe("interest source system", () => {
	it("adds interest from the start of the action, including while walking", () => {
		const entity = workerEntity("walking");
		const ctx = makeGameRuntime([entity]);
		const system = createInterestSystem(ctx);

		system(0.016);
		expect(entity.interest?.group).toBe("work:chop");
	});

	it("decays chat reactions over time", () => {
		let now = 0;
		const entity = workerEntity("working");
		const ctx = makeGameRuntime([entity], {
			nowMs: () => now * 1000,
			nowSec: () => now,
		});
		const system = createInterestSystem(ctx);

		reactToViewer(ctx.world, entity, now);
		expect(entity.interest?.reactions).toBe(1);

		const tau = ctx.settings.camera.chatTau;
		now = tau;
		system(tau);
		expect(entity.interest?.reactions).toBeCloseTo(Math.exp(-1), 3);
	});

	it("ignores reactions from viewers without an active action", () => {
		const entity = workerEntity("walking");
		entity.worker!.phaseIndex = 1;
		const ctx = makeGameRuntime([entity]);

		reactToViewer(ctx.world, entity, 0);
		expect(entity.interest).toBeUndefined();
	});
});
