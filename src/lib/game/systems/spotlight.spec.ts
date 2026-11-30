import { AnimatedSprite, BitmapFont, BitmapText, Texture } from "pixi.js";
import { describe, expect, it } from "vitest";
import { VIEWER_LABEL_FONT_SIZE } from "../config.js";
import { createLayout } from "../layout.js";
import { makeRenderContext, makeEntity } from "../testing.js";
import { createSpotlightSystem } from "./spotlight.js";
import { VIEWER_LABEL_FONT } from "./viewer-render.js";

describe("spotlight system", () => {
	it("shows a focused viewer in the window layer", () => {
		BitmapFont.install({
			name: VIEWER_LABEL_FONT,
			style: {
				fontFamily: "sans-serif",
				fontSize: VIEWER_LABEL_FONT_SIZE,
				fill: "#ffffff",
			},
			chars: [["\u0020", "\u007e"], ["\u0400", "\u04ff"], " "],
		});
		const ctx = makeRenderContext([], {
			layout: createLayout({ width: 1920, height: 1080 }, "background"),
		});
		const identity = {
			userId: "1",
			user: "viewer",
			login: "viewer",
			lastSeen: 0,
		};
		const viewer = makeEntity({ viewer: identity });
		const source = new AnimatedSprite([Texture.WHITE], false);
		ctx.render.registry.sprites.set(viewer, source);
		ctx.render.camera.camera.focus = { target: viewer, phase: 0, elapsed: 0 };

		const system = createSpotlightSystem(ctx);
		system(0);

		expect(ctx.render.layers.spotlight.children[0]).toBeInstanceOf(
			AnimatedSprite,
		);
		expect(ctx.render.layers.spotlight.children[1]).toBeInstanceOf(BitmapText);
		expect((ctx.render.layers.spotlight.children[1] as BitmapText).text).toBe(
			identity.user,
		);
	});
});
