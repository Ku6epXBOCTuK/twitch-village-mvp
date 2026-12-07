import { describe, expect, it } from "vitest";
import { focusViewerEffect } from "../../effects/catalog.js";
import { createEffectRunner } from "../../effects/runner.js";
import {
	CAMERA_DRIFT_PAN,
	FOCUS_PHASES,
	MAP_HEIGHT_PX,
	MAP_WIDTH_PX,
} from "../../sim/config.js";
import {
	createDirectorState,
	findDirector,
} from "../../sim/interest/director.js";
import type { EffectTarget } from "../../sim/types.js";
import { makeEntity, makeRenderContext } from "../../testing.js";
import type { RenderContext } from "../render-context.js";
import { createCameraSystem } from "./camera.js";
import { createCameraFocusSystem } from "./camera-focus.js";

function deps(ctx: RenderContext) {
	return {
		world: ctx.game.world,
		viewport: ctx.game.viewport,
		camera: ctx.render.camera.camera,
		registry: ctx.render.registry,
		layers: {
			window: ctx.render.layers.window,
			world: ctx.render.layers.world,
		},
	};
}

function directorFocus(
	ctx: RenderContext,
	target: EffectTarget | undefined,
	generation: number,
) {
	const director =
		findDirector(ctx.game.world) ??
		ctx.game.world.add({ director: createDirectorState(0) });
	ctx.game.world.update(director, "director", {
		...director.director,
		focusEntity: target,
		generation,
	});
}

describe("camera focus system", () => {
	it("follows the director target when it changes", () => {
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const ctx = makeRenderContext([target]);
		const generation = 1;
		directorFocus(ctx, target, generation);
		const focus = createCameraFocusSystem(ctx);
		const camera = createCameraSystem(ctx);

		focus(0);
		camera(CAMERA_DRIFT_PAN);

		expect(ctx.render.camera.camera.center.x).toBeCloseTo(target.position.x);
		expect(ctx.render.camera.camera.center.y).toBeCloseTo(target.position.y);
		expect(ctx.render.camera.camera.tracked?.generation).toBe(generation);
	});

	it("lets a focus request override the director until the cinematic ends", () => {
		const viewer = makeEntity({ position: { x: 200, y: 300 } });
		const other = makeEntity({ position: { x: 1000, y: 500 } });
		const ctx = makeRenderContext([viewer, other]);
		const initialGeneration = 1;
		directorFocus(ctx, other, initialGeneration);
		const focus = createCameraFocusSystem(ctx);
		const camera = createCameraSystem(ctx);

		focus(0);
		camera(CAMERA_DRIFT_PAN);
		ctx.game.world.add({ focusRequest: { target: viewer } });

		focus(0);
		expect(ctx.render.camera.camera.focus?.target).toBe(viewer);
		expect([...ctx.game.world.with("focusRequest")]).toHaveLength(0);

		const generation = initialGeneration + 1;
		directorFocus(ctx, other, generation);
		focus(0);
		expect(ctx.render.camera.camera.focus?.target).toBe(viewer);

		for (const duration of FOCUS_PHASES) {
			focus(duration + 0.001);
			camera(duration + 0.001);
		}
		expect(ctx.render.camera.camera.focus).toBeUndefined();

		focus(0);
		expect(ctx.render.camera.camera.tracked?.generation).toBe(generation);
	});

	it("uses the last focus request when several arrive in one frame", () => {
		const first = makeEntity({ position: { x: 200, y: 300 } });
		const second = makeEntity({ position: { x: 400, y: 600 } });
		const ctx = makeRenderContext([first, second]);
		const focus = createCameraFocusSystem(ctx);

		ctx.game.world.add({ focusRequest: { target: first } });
		ctx.game.world.add({ focusRequest: { target: second } });
		focus(0);

		expect(ctx.render.camera.camera.focus?.target).toBe(second);
		expect([...ctx.game.world.with("focusRequest")]).toHaveLength(0);
	});

	it("resets the camera when the focused target leaves the world", () => {
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const ctx = makeRenderContext([target]);
		const focus = createCameraFocusSystem(ctx);

		ctx.game.world.add({ focusRequest: { target } });
		focus(0);
		ctx.game.world.remove(target);
		focus(0.1);

		expect(ctx.render.camera.camera.focus).toBeUndefined();
		expect(ctx.render.camera.camera.center.x).toBeCloseTo(MAP_WIDTH_PX / 2);
		expect(ctx.render.camera.camera.center.y).toBeCloseTo(MAP_HEIGHT_PX / 2);
	});

	it("emits a focus request from the focusViewer effect", () => {
		const target = makeEntity({ position: { x: 100, y: 100 } });
		const ctx = makeRenderContext([target]);
		const runner = createEffectRunner(deps(ctx));

		runner.play(focusViewerEffect, target);

		expect([...ctx.game.world.with("focusRequest")]).toHaveLength(1);
		runner.dispose();
	});

	it("keeps focusViewer unique when replayed for another viewer", () => {
		const first = makeEntity({ position: { x: 100, y: 100 } });
		const second = makeEntity({ position: { x: 300, y: 400 } });
		const ctx = makeRenderContext([first, second]);
		const runner = createEffectRunner(deps(ctx));

		runner.play(focusViewerEffect, first);
		runner.play(focusViewerEffect, second);

		const requests = [...ctx.game.world.with("focusRequest")];
		expect(requests[requests.length - 1].focusRequest.target).toBe(second);
		expect(ctx.render.layers.window.children).toHaveLength(1);
		runner.dispose();
	});
});
