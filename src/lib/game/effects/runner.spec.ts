import type { Container, Sprite } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import { lastPublishedPixels } from "../../../../tests/setup/canvas.js";
import type { EffectContext } from "../render-context.js";
import { makeEffectContext, makeEntity } from "../testing.js";
import type { Entity } from "../types.js";
import { mapScale } from "../viewport.js";
import { zoomTo } from "./actions.js";
import { campfireEffect } from "./catalog.js";
import { createEffectRunner } from "./runner.js";
import type { EffectDefinition } from "./types.js";

function context(entities: Entity[]): EffectContext {
	return makeEffectContext(entities);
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

function spriteOf(ctx: EffectContext): Sprite {
	return (ctx.worldLayer.children[0] as Container).children[0] as Sprite;
}

describe("effect runner", () => {
	it("runs phases in order and cleans up", () => {
		const { definition, enter, update, exit } = register();
		const target: Entity = makeEntity({ position: { x: 0, y: 0 } });
		const ctx = context([target]);
		const runner = createEffectRunner(ctx);

		expect(runner.play(definition, target)).toBe(true);
		expect(runner.play(definition, target)).toBe(false);
		expect(enter).toHaveBeenCalledTimes(1);

		runner.update(0.5);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(1);
		expect(update).toHaveBeenCalled();

		runner.update(0.5);
		expect(exit).toHaveBeenCalledTimes(2);
		expect(runner.isPlaying(definition)).toBe(false);
		expect(ctx.app.stage.children).toHaveLength(0);

		runner.dispose();
	});

	it("cancels an effect when its target leaves the world", () => {
		const exit = vi.fn();
		const definition: EffectDefinition = {
			phases: [{ duration: 1, actions: [() => ({ exit })] }],
		};
		const target: Entity = makeEntity({ position: { x: 0, y: 0 } });
		const ctx = context([target]);
		const runner = createEffectRunner(ctx);
		runner.play(definition, target);

		ctx.world.clear();
		runner.update(0.1);

		expect(exit).toHaveBeenCalledTimes(1);
		expect(runner.isPlaying(definition)).toBe(false);
		runner.dispose();
	});

	it("ignores an effect with no phases", () => {
		const runner = createEffectRunner(context([]));
		expect(runner.play({ phases: [] }, makeEntity())).toBe(false);
		runner.dispose();
	});

	it("animates an ambient effect at a world position until stopped", () => {
		const ctx = context([]);
		const runner = createEffectRunner(ctx);

		expect(runner.playAt(campfireEffect, { x: 0, y: 0 })).toBe(true);
		expect(runner.playAt(campfireEffect, { x: 0, y: 0 })).toBe(false);

		const layer = ctx.worldLayer.children[0] as Container;
		expect(layer.children[0]).toBeDefined();
		runner.update(0.5);
		const first = lastPublishedPixels()?.slice();
		runner.update(0.5);

		expect(lastPublishedPixels()).not.toEqual(first);
		expect(runner.isPlaying(campfireEffect)).toBe(true);
		expect(ctx.app.stage.children).toHaveLength(0);

		runner.stop(campfireEffect);
		expect(ctx.worldLayer.children).toHaveLength(0);
		runner.dispose();
	});

	it("keeps an ambient effect when its world is cleared", () => {
		const ctx = context([]);
		const runner = createEffectRunner(ctx);
		runner.playAt(campfireEffect, { x: 0, y: 0 });
		ctx.world.clear();
		runner.update(0.1);

		expect(runner.isPlaying(campfireEffect)).toBe(true);
		runner.dispose();
	});

	it("isolates action state between two runners playing the same definition", () => {
		const firstCtx = context([]);
		const secondCtx = context([]);
		const first = createEffectRunner(firstCtx);
		const second = createEffectRunner(secondCtx);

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

	it("retargets an active effect and restarts its first phase", () => {
		const targets: Entity[] = [];
		const definition: EffectDefinition = {
			phases: [
				{
					duration: 1,
					actions: [
						(runtime) => ({
							enter: () => targets.push(runtime.target),
						}),
					],
				},
			],
		};
		const first = makeEntity({ position: { x: 0, y: 0 } });
		const second = makeEntity({ position: { x: 100, y: 100 } });
		const ctx = context([first, second]);
		const runner = createEffectRunner(ctx);

		runner.play(definition, first);
		runner.update(0.5);
		expect(runner.retarget(definition, second)).toBe(true);
		expect(targets).toEqual([first, second]);

		runner.update(0.5);
		expect(runner.isPlaying(definition)).toBe(true);
		runner.dispose();
	});

	it("resets the camera when a focused effect ends during an ambient one", () => {
		const ctx = context([]);
		const target: Entity = makeEntity({ position: { x: 100, y: 100 } });
		ctx.world.add(target);
		const definition: EffectDefinition = {
			phases: [
				{ duration: 0.5, actions: [zoomTo(4, 0.5)] },
				{ duration: 0.5, actions: [] },
			],
		};
		const runner = createEffectRunner(ctx);
		runner.playAt(campfireEffect, { x: 0, y: 0 });
		runner.play(definition, target);

		runner.update(0.25);
		runner.update(0.25);
		expect(ctx.worldLayer.scale.x).toBeCloseTo(4);
		expect(runner.isPlaying(campfireEffect)).toBe(true);

		runner.update(0.5);
		expect(ctx.worldLayer.scale.x).toBeCloseTo(mapScale(ctx.screen));
		expect(runner.isPlaying(definition)).toBe(false);

		runner.dispose();
	});
});
