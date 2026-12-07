import type { AnimatedSprite, Container, Sprite } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import type { RenderContext } from "../render/render-context.js";
import { makeRenderContext, makeEntity } from "../testing.js";
import type { Entity } from "../sim/types.js";
import { campfireEffect } from "./catalog.js";
import { createEffectRunner } from "./runner.js";
import type { EffectDefinition } from "./types.js";

function context(entities: Entity[]): RenderContext {
	return makeRenderContext(entities);
}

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

function register(playback: EffectDefinition["playback"] = "ambient") {
	const enter = vi.fn();
	const update = vi.fn();
	const exit = vi.fn();
	const definition: EffectDefinition = {
		playback,
		phases: [
			{ duration: 0.5, actions: [() => ({ enter, update, exit })] },
			{ duration: 0.5, actions: [() => ({ enter, update, exit })] },
		],
	};
	return { definition, enter, update, exit };
}

function spriteOf(ctx: RenderContext): Sprite {
	return (ctx.render.layers.world.children[0] as Container)
		.children[0] as Sprite;
}

describe("effect runner", () => {
	it("runs phases in order and cleans up", () => {
		const { definition, enter, update, exit } = register();
		const target = makeEntity({ position: { x: 0, y: 0 } });
		const ctx = context([target]);
		const runner = createEffectRunner(deps(ctx));

		runner.play(definition, target);
		expect(enter).toHaveBeenCalledTimes(1);

		runner.update(0.5);
		expect(enter).toHaveBeenCalledTimes(definition.phases.length);
		expect(exit).toHaveBeenCalledTimes(definition.phases.length - 1);
		expect(update).toHaveBeenCalled();

		runner.update(0.5);
		expect(exit).toHaveBeenCalledTimes(definition.phases.length);
		expect(ctx.render.layers.window.children).toHaveLength(0);
		expect(ctx.render.app.stage.children).toHaveLength(0);

		runner.dispose();
	});

	it("cancels an effect when its target leaves the world", () => {
		const exit = vi.fn();
		const definition: EffectDefinition = {
			playback: "ambient",
			phases: [{ duration: 1, actions: [() => ({ exit })] }],
		};
		const target = makeEntity({ position: { x: 0, y: 0 } });
		const ctx = context([target]);
		const runner = createEffectRunner(deps(ctx));
		runner.play(definition, target);

		ctx.game.world.clear();
		runner.update(0.1);

		expect(exit).toHaveBeenCalledTimes(1);
		expect(ctx.render.layers.window.children).toHaveLength(0);
		runner.dispose();
	});

	it("ignores an effect with no phases", () => {
		const ctx = context([]);
		const runner = createEffectRunner(deps(ctx));
		runner.play({ phases: [], playback: "ambient" }, makeEntity());

		expect(ctx.render.layers.window.children).toHaveLength(0);
		runner.dispose();
	});

	it("replaces an exclusive effect instead of stacking it", () => {
		const { definition, enter, exit } = register("exclusive");
		const first = makeEntity({ position: { x: 0, y: 0 } });
		const second = makeEntity({ position: { x: 100, y: 100 } });
		const ctx = context([first, second]);
		const runner = createEffectRunner(deps(ctx));

		runner.play(definition, first);
		runner.play(definition, second);

		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(1);
		expect(ctx.render.layers.window.children).toHaveLength(1);
		runner.dispose();
	});

	it("animates an ambient effect at a world position", () => {
		const ctx = context([]);
		const runner = createEffectRunner(deps(ctx));

		runner.playAt(campfireEffect, { x: 0, y: 0 });

		const layer = ctx.render.layers.world.children[0] as Container;
		expect(layer.children[0]).toBeDefined();
		const sprite = layer.children[0] as AnimatedSprite;
		runner.update(0.5);
		const first = sprite.currentFrame;
		runner.update(0.5);

		expect(sprite.currentFrame).not.toBe(first);
		expect(ctx.render.layers.world.children).toHaveLength(1);
		expect(ctx.render.app.stage.children).toHaveLength(0);

		runner.dispose();
		expect(ctx.render.layers.world.children).toHaveLength(0);
	});

	it("plays one definition at several world positions at once", () => {
		const ctx = context([]);
		const runner = createEffectRunner(deps(ctx));

		runner.playAt(campfireEffect, { x: 0, y: 0 });
		runner.playAt(campfireEffect, { x: 200, y: 100 });

		const layers = ctx.render.layers.world.children as Container[];
		expect(layers).toHaveLength(2);
		const sprites = layers.map((layer) => layer.children[0] as AnimatedSprite);
		expect(sprites[0]).not.toBe(sprites[1]);

		runner.update(0.5);
		const frame = sprites[0].currentFrame;
		runner.update(0.5);
		expect(sprites[0].currentFrame).not.toBe(frame);
		expect(sprites[1].currentFrame).not.toBe(frame);

		runner.dispose();
		expect(ctx.render.layers.world.children).toHaveLength(0);
	});

	it("keeps an ambient effect when its world is cleared", () => {
		const ctx = context([]);
		const runner = createEffectRunner(deps(ctx));
		runner.playAt(campfireEffect, { x: 0, y: 0 });
		ctx.game.world.clear();
		runner.update(0.1);

		expect(ctx.render.layers.world.children).toHaveLength(1);
		runner.dispose();
	});

	it("isolates action state between two runners playing the same definition", () => {
		const firstCtx = context([]);
		const secondCtx = context([]);
		const first = createEffectRunner(deps(firstCtx));
		const second = createEffectRunner(deps(secondCtx));

		first.playAt(campfireEffect, { x: 0, y: 0 });
		second.playAt(campfireEffect, { x: 0, y: 0 });
		const firstSprite = spriteOf(firstCtx);
		const secondSprite = spriteOf(secondCtx);
		expect(firstSprite).not.toBe(secondSprite);

		first.dispose();
		expect(firstSprite.destroyed).toBe(true);
		expect(secondSprite.destroyed).toBe(false);
		second.update(0.1);
		expect(secondCtx.render.layers.world.children).toHaveLength(1);

		second.dispose();
	});

	it("does not change the camera while running effects", () => {
		const ctx = context([]);
		const target = makeEntity({ position: { x: 100, y: 100 } });
		ctx.game.world.add(target);
		const definition: EffectDefinition = {
			playback: "ambient",
			phases: [{ duration: 0.5, actions: [] }],
		};
		const runner = createEffectRunner(deps(ctx));
		const before = { ...ctx.render.camera.camera.center };

		runner.play(definition, target);
		runner.update(0.5);

		expect(ctx.render.camera.camera.center).toEqual(before);
		expect(ctx.render.layers.world.scale.x).toBe(ctx.render.camera.camera.zoom);
		runner.dispose();
	});
});
