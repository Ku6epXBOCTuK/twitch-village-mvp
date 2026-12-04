import { AnimatedSprite, type BitmapText, Container, Texture } from "pixi.js";
import { describe, expect, it } from "vitest";
import { ANIMAL_SCALE } from "../../sim/animals.js";
import { VIEWER_HEIGHT } from "../../sim/config.js";
import { createRenderContext, type RenderContext } from "../render-context.js";
import { spawnAnimal } from "../../sim/spawn.js";
import { makeEntity, makeGameAssets, makeGameRuntime } from "../../testing.js";
import { createAnimalRenderSystem } from "./animal-render.js";
import { LABEL_GAP } from "./animated-sprites.js";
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
	return createRenderContext(makeGameRuntime(), {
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
	ctx.game.world.add(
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

		const initialPhase = state.phase;
		advanceAnimation(sprite, state, textures, 0.1, 1);

		expect(state.phase).not.toBe(initialPhase);
		expect(state.phase).toBeLessThan(textures.length);
		expect(sprite.currentFrame).toBe(Math.floor(state.phase));
	});
});

describe("render animation", () => {
	it("staggers viewer start frames and keeps them off the shared ticker", () => {
		const frameCount = 6;
		const ctx = renderContext(frameCount);
		const system = createViewerRenderSystem(ctx, sequence(0.1, 0.5, 0.8, 0.5));
		const first = addViewer(ctx, "a");
		const second = addViewer(ctx, "b");
		const firstSprite = ctx.render.registry.sprites.get(
			first,
		) as AnimatedSprite;
		const secondSprite = ctx.render.registry.sprites.get(
			second,
		) as AnimatedSprite;
		const firstStart = firstSprite.currentFrame;
		const secondStart = secondSprite.currentFrame;

		expect(firstStart).not.toBe(secondStart);
		expect(firstStart).toBeGreaterThanOrEqual(0);
		expect(firstStart).toBeLessThan(frameCount);
		expect(secondStart).toBeLessThan(frameCount);
		expect(firstSprite.playing).toBe(false);

		system(1);

		expect(firstSprite.currentFrame).not.toBe(firstStart);
		expect(secondSprite.currentFrame).not.toBe(secondStart);
		expect(firstSprite.currentFrame).toBeLessThan(frameCount);
		expect(secondSprite.currentFrame).toBeLessThan(frameCount);
		system.dispose?.();
	});

	it("centers the viewer label above the sprite", () => {
		const ctx = renderContext(6);
		const system = createViewerRenderSystem(ctx, sequence(0.5));
		const viewer = addViewer(ctx, "named", { x: 120, y: 80 });
		system(1);

		const sprite = ctx.render.registry.sprites.get(viewer) as AnimatedSprite;
		const label = ctx.render.registry.labels.get(viewer) as BitmapText;
		expect(label.anchor.x).toBe(0.5);
		expect(label.anchor.y).toBe(1);
		expect(label.x).toBe(viewer.position.x);
		expect(label.y).toBeCloseTo(sprite.y - VIEWER_HEIGHT / 2 - LABEL_GAP);
		system.dispose?.();
	});

	it("applies the per-viewer speed variation", () => {
		const ctx = renderContext(6);
		const system = createViewerRenderSystem(ctx, sequence(0, 0, 0, 1));
		const slow = addViewer(ctx, "slow");
		const fast = addViewer(ctx, "fast");
		const slowSprite = ctx.render.registry.sprites.get(slow) as AnimatedSprite;
		const fastSprite = ctx.render.registry.sprites.get(fast) as AnimatedSprite;
		const slowStart = slowSprite.currentFrame;
		const fastStart = fastSprite.currentFrame;

		system(1);

		expect(slowSprite.currentFrame).not.toBe(slowStart);
		expect(fastSprite.currentFrame).not.toBe(fastStart);
		expect(slowSprite.currentFrame).not.toBe(fastSprite.currentFrame);
		system.dispose?.();
	});

	it("staggers animal start frames and advances them by dt", () => {
		const frameCount = 4;
		const ctx = renderContext(frameCount);
		const system = createAnimalRenderSystem(ctx, sequence(0.5, 0.5));
		const animal = ctx.game.world.add(
			makeEntity({ animal: "pig", position: { x: 0, y: 0 } }),
		);
		const sprite = ctx.render.registry.sprites.get(animal) as AnimatedSprite;

		const startFrame = sprite.currentFrame;
		expect(startFrame).toBeGreaterThanOrEqual(0);
		expect(startFrame).toBeLessThan(frameCount);
		expect(sprite.playing).toBe(false);

		system(1);

		expect(sprite.currentFrame).not.toBe(startFrame);
		expect(sprite.currentFrame).toBeLessThan(frameCount);
		system.dispose?.();
	});

	it("does not scale animal sprites with viewer_scale", () => {
		const textures = makeTextures(4);
		const game = makeGameRuntime([], { settings: { viewerScale: 3 } });
		const ctx = createRenderContext(game, {
			app: { stage: new Container(), renderer: { render() {} } },
			assets: makeGameAssets({ textures }),
		});
		const system = createAnimalRenderSystem(ctx, () => 0.5);
		const animal = spawnAnimal(game, "chicken");
		const sprite = ctx.render.registry.sprites.get(animal) as AnimatedSprite;

		expect(Math.abs(sprite.scale.x)).toBeCloseTo(ANIMAL_SCALE);
		expect(sprite.scale.y).toBeCloseTo(ANIMAL_SCALE);
		system.dispose?.();
	});
});
