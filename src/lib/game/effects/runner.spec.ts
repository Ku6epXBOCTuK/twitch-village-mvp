import type { AnimatedSprite, Container } from "pixi.js";
import { describe, expect, it } from "vitest";
import { makeRenderContext } from "../testing.js";
import { CAMPFIRE_FX } from "./catalog.js";
import { createEffectRunner } from "./runner.js";

function deps(ctx: ReturnType<typeof makeRenderContext>) {
	return {
		viewport: ctx.game.viewport,
		layers: { world: ctx.render.layers.world },
	};
}

function spriteOf(ctx: ReturnType<typeof makeRenderContext>): AnimatedSprite {
	const layer = ctx.render.layers.world.children[0] as Container;
	return layer.children[0] as AnimatedSprite;
}

describe("ambient effect runner", () => {
	it("animates an fx at a world position", () => {
		const ctx = makeRenderContext();
		const runner = createEffectRunner(deps(ctx));

		runner.playAt(CAMPFIRE_FX, { x: 0, y: 0 });
		expect(spriteOf(ctx)).toBeDefined();
		runner.update(0.5);
		const before = spriteOf(ctx).currentFrame;
		runner.update(0.5);

		expect(spriteOf(ctx).currentFrame).not.toBe(before);
		runner.dispose();
		expect(ctx.render.layers.world.children).toHaveLength(0);
	});

	it("isolates sprite state between two runners", () => {
		const first = makeRenderContext();
		const second = makeRenderContext();
		const firstRunner = createEffectRunner(deps(first));
		const secondRunner = createEffectRunner(deps(second));

		firstRunner.playAt(CAMPFIRE_FX, { x: 0, y: 0 });
		secondRunner.playAt(CAMPFIRE_FX, { x: 0, y: 0 });
		const firstSprite = spriteOf(first);
		expect(spriteOf(second)).not.toBe(firstSprite);

		firstRunner.dispose();
		expect(firstSprite.destroyed).toBe(true);
		expect(spriteOf(second).destroyed).toBe(false);
		secondRunner.dispose();
	});

	it("stops active campfire fx", () => {
		const ctx = makeRenderContext();
		const runner = createEffectRunner(deps(ctx));

		runner.playAt(CAMPFIRE_FX, { x: 0, y: 0 });
		runner.playAt(CAMPFIRE_FX, { x: 10, y: 10 });
		const firstSprite = spriteOf(ctx);
		runner.stop(CAMPFIRE_FX);

		expect(firstSprite.destroyed).toBe(true);
		expect(ctx.render.layers.world.children).toHaveLength(0);
		runner.dispose();
	});
});
