import { describe, expect, it } from "vitest";
import { cameraPanTo } from "../camera.js";
import { makeEffectContext, makeEntity } from "../testing.js";
import { createCameraSystem } from "./camera.js";

describe("camera system", () => {
	it("applies the camera component to the world layer", () => {
		const ctx = makeEffectContext();
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const system = createCameraSystem(ctx);
		const state = ctx.camera.camera;

		cameraPanTo(state, target, 0.5);
		system(0.5);

		expect(ctx.worldLayer.scale.x).toBe(state.zoom);
		expect(ctx.worldLayer.x).toBe(
			Math.round(ctx.screen.width / 2 - state.center.x * state.zoom),
		);
		expect(ctx.worldLayer.y).toBe(
			Math.round(ctx.screen.height / 2 - state.center.y * state.zoom),
		);
	});
});
