import { AnimatedSprite, Container, Texture } from "pixi.js";
import { describe, expect, it } from "vitest";
import type { RenderContext } from "../context.js";
import { makeGameContext } from "../testing.js";
import type { Entity } from "../types.js";
import {
	ANIMATION_SPEED_VARIATION,
	advanceAnimation,
	createAnimationState,
} from "./animation-state.js";
import { createAnimalRenderSystem } from "./animal-render.js";
import { createViewerRenderSystem } from "./viewer-render.js";

const makeTextures = (count: number) =>
	Array.from({ length: count }, () => Texture.EMPTY);

function renderContext(frameCount: number) {
	const textures = makeTextures(frameCount);
	return {
		...makeGameContext(),
		worldLayer: new Container(),
		assets: {
			player: { walkRight: textures, idleFront: textures },
			playerActions: {
				chop: textures,
				mine: textures,
				farm: textures,
				water: textures,
			},
			animals: {
				chicken: textures,
				cow: textures,
				pig: textures,
				sheep: textures,
			},
		},
	} as unknown as RenderContext;
}

const sequence = (...values: number[]) => {
	let index = 0;
	return () => values[index++] ?? 0.5;
};

const addViewer = (ctx: RenderContext, userId: string) =>
	ctx.world.add({
		viewer: { userId, user: userId, login: userId, lastSeen: 0 },
		position: { x: 0, y: 0 },
	} satisfies Partial<Entity>);

describe("animation state", () => {
	it("seeds the phase and keeps speed within the variation range", () => {
		const slow = createAnimationState(() => 0, 4);
		const fast = createAnimationState(() => 1, 4);

		expect(slow.phase).toBe(0);
		expect(fast.phase).toBe(4);
		expect(slow.speedScale).toBeCloseTo(1 - ANIMATION_SPEED_VARIATION);
		expect(fast.speedScale).toBeCloseTo(1 + ANIMATION_SPEED_VARIATION);
	});

	it("advances and wraps the displayed frame", () => {
		const textures = makeTextures(4);
		const sprite = new AnimatedSprite(textures, false);
		const state = createAnimationState(sequence(0.25, 0), 4);

		advanceAnimation(sprite, state, textures, 0.1, 1);

		expect(state.phase).toBeCloseTo(2.4);
		expect(sprite.currentFrame).toBe(2);
	});
});

describe("render animation", () => {
	it("staggers viewer start frames and keeps them off the shared ticker", () => {
		const ctx = renderContext(6);
		const system = createViewerRenderSystem(ctx, sequence(0.1, 0.5, 0.8, 0.5));
		const first = addViewer(ctx, "a");
		const second = addViewer(ctx, "b");
		const firstSprite = first.sprite as AnimatedSprite;
		const secondSprite = second.sprite as AnimatedSprite;

		expect(firstSprite.currentFrame).toBe(0);
		expect(secondSprite.currentFrame).toBe(4);
		expect(firstSprite.playing).toBe(false);

		system(1);

		expect(firstSprite.currentFrame).toBe(5);
		expect(secondSprite.currentFrame).toBe(3);
		system.dispose?.();
	});

	it("applies the per-viewer speed variation", () => {
		const ctx = renderContext(6);
		const system = createViewerRenderSystem(ctx, sequence(0, 0, 0, 1));
		const slow = addViewer(ctx, "slow");
		const fast = addViewer(ctx, "fast");

		system(1);

		expect((slow.sprite as AnimatedSprite).currentFrame).toBe(3);
		expect((fast.sprite as AnimatedSprite).currentFrame).toBe(5);
		system.dispose?.();
	});

	it("staggers animal start frames and advances them by dt", () => {
		const ctx = renderContext(4);
		const system = createAnimalRenderSystem(ctx, sequence(0.5, 0.5));
		const animal = ctx.world.add({
			animal: "pig",
			position: { x: 0, y: 0 },
		} satisfies Partial<Entity>);
		const sprite = animal.sprite as AnimatedSprite;

		expect(sprite.currentFrame).toBe(2);
		expect(sprite.playing).toBe(false);

		system(1);

		expect(sprite.currentFrame).toBe(1);
		system.dispose?.();
	});
});
