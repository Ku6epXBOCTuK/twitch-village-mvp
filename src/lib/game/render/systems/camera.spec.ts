import { describe, expect, it } from "vitest";
import { cameraPanTo } from "../../sim/camera.js";
import { makeRenderContext, makeEntity } from "../../testing.js";
import { createCameraSystem } from "./camera.js";

describe("camera system", () => {
	it("applies the camera component to the world layer", () => {
		const ctx = makeRenderContext();
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const system = createCameraSystem(ctx);
		const state = ctx.render.camera.camera;

		cameraPanTo(state, target, 0.5);
		system(0.5);

		expect(ctx.render.layers.world.scale.x).toBe(state.zoom);
		expect(ctx.render.layers.world.x).toBe(
			Math.round(
				ctx.game.viewport.screen.width / 2 - state.center.x * state.zoom,
			),
		);
		expect(ctx.render.layers.world.y).toBe(
			Math.round(
				ctx.game.viewport.screen.height / 2 - state.center.y * state.zoom,
			),
		);
	});
});
