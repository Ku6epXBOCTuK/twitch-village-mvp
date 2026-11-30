import { AnimatedSprite, type BitmapText, Container, Texture } from "pixi.js";
import { describe, expect, it } from "vitest";
import { ANIMAL_SCALE } from "../animals.js";
import { createRenderContext, type RenderContext } from "../render-context.js";
import { spawnAnimal } from "../spawn.js";
import { makeEntity, makeGameAssets, makeGameContext } from "../testing.js";
import { createAnimalRenderSystem } from "./animal-render.js";
import {
	ANIMATION_SPEED_VARIATION,
	advanceAnimation,
	createAnimationState,
} from "./animation-state.js";
import { createViewerRenderSystem } from "./viewer-render.js";

const makeTextures = (count: number) =>
	Array.from({ length: count }, () => Texture.EMPTY);

function renderContext(frameCount: number): RenderContext {
	const textures = makeTextures(frameCount);
	return createRenderContext(makeGameContext(), {
		app: { stage: new Container(), renderer: { render() {} } },
		assets: makeGameAssets({ textures }),
	});
}

const sequence = (...values: number[]) => {
	let index = 0;
	return () => values[index++] ?? 0.5;
};

const addViewer = (
	ctx: RenderContext,
	userId: string,
	position = { x: 0, y: 0 },
) =>
	ctx.world.add(
		makeEntity({
			viewer: { userId, user: userId, login: userId, lastSeen: 0 },
			position,
		}),
	);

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
		const firstSprite = ctx.registry.sprites.get(first) as AnimatedSprite;
		const secondSprite = ctx.registry.sprites.get(second) as AnimatedSprite;

		expect(firstSprite.currentFrame).toBe(0);
		expect(secondSprite.currentFrame).toBe(4);
		expect(firstSprite.playing).toBe(false);

		system(1);

		expect(firstSprite.currentFrame).toBe(5);
		expect(secondSprite.currentFrame).toBe(3);
		system.dispose?.();
	});

	it("centers the viewer label above the sprite", () => {
		const ctx = renderContext(6);
		const system = createViewerRenderSystem(ctx, sequence(0.5));
		const viewer = addViewer(ctx, "named", { x: 120, y: 80 });
		system(1);

		const sprite = ctx.registry.sprites.get(viewer) as AnimatedSprite;
		const label = ctx.registry.labels.get(viewer) as BitmapText;
		expect(label.anchor.x).toBe(0.5);
		expect(label.anchor.y).toBe(1);
		expect(label.x).toBe(120);
		expect(label.y).toBeCloseTo(sprite.y - sprite.height / 2 - 4);
		system.dispose?.();
	});

	it("applies the per-viewer speed variation", () => {
		const ctx = renderContext(6);
		const system = createViewerRenderSystem(ctx, sequence(0, 0, 0, 1));
		const slow = addViewer(ctx, "slow");
		const fast = addViewer(ctx, "fast");

		system(1);

		expect(
			(ctx.registry.sprites.get(slow) as AnimatedSprite).currentFrame,
		).toBe(3);
		expect(
			(ctx.registry.sprites.get(fast) as AnimatedSprite).currentFrame,
		).toBe(5);
		system.dispose?.();
	});

	it("staggers animal start frames and advances them by dt", () => {
		const ctx = renderContext(4);
		const system = createAnimalRenderSystem(ctx, sequence(0.5, 0.5));
		const animal = ctx.world.add(
			makeEntity({ animal: "pig", position: { x: 0, y: 0 } }),
		);
		const sprite = ctx.registry.sprites.get(animal) as AnimatedSprite;

		expect(sprite.currentFrame).toBe(2);
		expect(sprite.playing).toBe(false);

		system(1);

		expect(sprite.currentFrame).toBe(1);
		system.dispose?.();
	});

	it("does not scale animal sprites with viewer_scale", () => {
		const textures = makeTextures(4);
		const ctx = createRenderContext(
			makeGameContext([], { settings: { viewerScale: 3 } }),
			{
				app: { stage: new Container(), renderer: { render() {} } },
				assets: makeGameAssets({ textures }),
			},
		);
		const system = createAnimalRenderSystem(ctx, () => 0.5);
		const animal = spawnAnimal(ctx, "chicken");
		const sprite = ctx.registry.sprites.get(animal) as AnimatedSprite;

		expect(Math.abs(sprite.scale.x)).toBeCloseTo(ANIMAL_SCALE);
		expect(sprite.scale.y).toBeCloseTo(ANIMAL_SCALE);
		system.dispose?.();
	});
});
