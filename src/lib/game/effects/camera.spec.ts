import { describe, expect, it } from "vitest";
import { MAP_HEIGHT_PX, MAP_WIDTH_PX } from "../config.js";
import type { EffectContext } from "../render-context.js";
import { makeEffectContext } from "../testing.js";
import { createCamera } from "./camera.js";

function context(): EffectContext {
	return makeEffectContext();
}

describe("camera", () => {
	it("keeps the map centered by default", () => {
		const ctx = context();
		const camera = createCamera(ctx);
		camera.apply();
		expect(ctx.worldLayer.scale.x).toBe(1);
		expect(ctx.worldLayer.x).toBe(-MAP_WIDTH_PX / 2 + ctx.screen.width / 2);
		expect(ctx.worldLayer.y).toBe(-MAP_HEIGHT_PX / 2 + ctx.screen.height / 2);
	});

	it("pans onto a target and zooms around it", () => {
		const ctx = context();
		const camera = createCamera(ctx);
		camera.panTo(() => ({ x: 1000, y: 500 }), 0.5);
		camera.update(0.5);
		expect(camera.toScreen({ x: 1000, y: 500 })).toEqual({
			x: ctx.screen.width / 2,
			y: ctx.screen.height / 2,
		});

		camera.zoomTo(4, 0.5);
		camera.update(0.5);
		camera.apply();
		expect(ctx.worldLayer.scale.x).toBe(4);
		expect(ctx.worldLayer.x).toBe(ctx.screen.width / 2 - 1000 * 4);
	});
});
