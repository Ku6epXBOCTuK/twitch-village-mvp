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

function register() {
	const enter = vi.fn();
	const update = vi.fn();
	const exit = vi.fn();
	const definition: EffectDefinition = {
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

		expect(runner.play(definition, target)).toBe(true);
		expect(runner.play(definition, target)).toBe(false);
		expect(enter).toHaveBeenCalledTimes(1);

		runner.update(0.5);
		expect(enter).toHaveBeenCalledTimes(definition.phases.length);
		expect(exit).toHaveBeenCalledTimes(definition.phases.length - 1);
		expect(update).toHaveBeenCalled();

		runner.update(0.5);
		expect(exit).toHaveBeenCalledTimes(definition.phases.length);
		expect(runner.isPlaying(definition)).toBe(false);
		expect(ctx.render.app.stage.children).toHaveLength(0);

		runner.dispose();
	});

	it("cancels an effect when its target leaves the world", () => {
		const exit = vi.fn();
		const definition: EffectDefinition = {
			phases: [{ duration: 1, actions: [() => ({ exit })] }],
		};
		const target = makeEntity({ position: { x: 0, y: 0 } });
		const ctx = context([target]);
		const runner = createEffectRunner(deps(ctx));
		runner.play(definition, target);

		ctx.game.world.clear();
		runner.update(0.1);

		expect(exit).toHaveBeenCalledTimes(1);
		expect(runner.isPlaying(definition)).toBe(false);
		runner.dispose();
	});

	it("ignores an effect with no phases", () => {
		const runner = createEffectRunner(deps(context([])));
		expect(runner.play({ phases: [] }, makeEntity())).toBe(false);
		runner.dispose();
	});

	it("animates an ambient effect at a world position until stopped", () => {
		const ctx = context([]);
		const runner = createEffectRunner(deps(ctx));

		expect(runner.playAt(campfireEffect, { x: 0, y: 0 })).toBe(true);
		expect(runner.playAt(campfireEffect, { x: 0, y: 0 })).toBe(false);

		const layer = ctx.render.layers.world.children[0] as Container;
		expect(layer.children[0]).toBeDefined();
		const sprite = layer.children[0] as AnimatedSprite;
		runner.update(0.5);
		const first = sprite.currentFrame;
		runner.update(0.5);

		expect(sprite.currentFrame).not.toBe(first);
		expect(runner.isPlaying(campfireEffect)).toBe(true);
		expect(ctx.render.app.stage.children).toHaveLength(0);

		runner.stop(campfireEffect);
		expect(ctx.render.layers.world.children).toHaveLength(0);
		runner.dispose();
	});

	it("keeps an ambient effect when its world is cleared", () => {
		const ctx = context([]);
		const runner = createEffectRunner(deps(ctx));
		runner.playAt(campfireEffect, { x: 0, y: 0 });
		ctx.game.world.clear();
		runner.update(0.1);

		expect(runner.isPlaying(campfireEffect)).toBe(true);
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

		first.stop(campfireEffect);
		expect(firstSprite.destroyed).toBe(true);
		expect(secondSprite.destroyed).toBe(false);
		second.update(0.1);
		expect(second.isPlaying(campfireEffect)).toBe(true);

		second.dispose();
	});

	it("does not change the camera while running effects", () => {
		const ctx = context([]);
		const target = makeEntity({ position: { x: 100, y: 100 } });
		ctx.game.world.add(target);
		const definition: EffectDefinition = {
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
