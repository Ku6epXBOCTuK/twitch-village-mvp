import { AnimatedSprite, BitmapText, Texture } from "pixi.js";
import { describe, expect, it } from "vitest";
import { makeEntity, makeRenderContext } from "../../testing.js";
import { createSpotlightSystem } from "./spotlight.js";

describe("spotlight system", () => {
	it("shows a focused viewer in the window layer", () => {
		const ctx = makeRenderContext([], {
			screen: { width: 1920, height: 1080 },
			mode: "background",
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
		ctx.game.world.add({
			timeline: {
				definitionId: "focusViewer",
				target: viewer,
				elapsed: 0,
				segment: 0,
			},
		});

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
