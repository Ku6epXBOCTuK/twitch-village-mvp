import { Sprite } from "pixi.js";
import { describe, expect, it } from "vitest";
import { EFFECT_PAN_DURATION, EFFECT_ZOOM_DURATION } from "../../sim/config.js";
import { makeEntity, makeRenderContext } from "../../testing.js";
import { createTimelineVisualSystem } from "./timeline-visual.js";

describe("timeline visual system", () => {
	it("draws the current segment and drops it when the timeline ends", () => {
		const target = makeEntity({ position: { x: 100, y: 100 } });
		const ctx = makeRenderContext([target], { mode: "background" });
		const system = createTimelineVisualSystem(ctx);
		const timeline = ctx.game.world.add({
			timeline: {
				definitionId: "focusViewer",
				target,
				elapsed: EFFECT_PAN_DURATION + EFFECT_ZOOM_DURATION + 0.1,
				segment: 2,
			},
		});

		system(0);

		const layer = ctx.render.layers.window.children[0] as {
			children: unknown[];
		};
		expect(layer.children.some((child) => child instanceof Sprite)).toBe(true);

		ctx.game.world.remove(timeline);
		system(0);

		expect(ctx.render.layers.window.children).toHaveLength(0);
		system.dispose?.();
	});
});
