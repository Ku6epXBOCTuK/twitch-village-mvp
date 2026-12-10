import {
	type AnimatedSprite,
	type BitmapText,
	Container,
	Texture,
} from "pixi.js";
import { describe, expect, it } from "vitest";
import { WORKS } from "#lib/domain/work.js";
import { ANIMAL_SCALE } from "../../sim/animals.js";
import { VIEWER_HEIGHT, WORK_DURATION } from "../../sim/config.js";
import { createWallet } from "../../sim/inventory.js";
import { spawnAnimal } from "../../sim/spawn.js";
import { createWorkSystem } from "../../sim/systems/work.js";
import type { Entity, Position, WorkKind } from "../../sim/types.js";
import {
	makeEntity,
	makeGameAssets,
	makeGameLevel,
	makeGameRuntime,
} from "../../testing.js";
import { createRenderContext, type RenderContext } from "../render-context.js";
import { createAnimalRenderSystem } from "./animal-render.js";
import { LABEL_GAP } from "./animated-sprites.js";
import { createViewerRenderSystem } from "./viewer-render.js";

const makeTextures = (count: number) =>
	Array.from({ length: count }, () => Texture.EMPTY);

const sequence = (...values: number[]) => {
	let index = 0;
	return () => values[index++] ?? 0.5;
};

function renderContext(
	frameCount: number,
	entities: Entity[] = [],
): RenderContext {
	const textures = makeTextures(frameCount);
	return createRenderContext(makeGameRuntime(entities), {
		app: { stage: new Container(), renderer: { render() {} } },
		assets: makeGameAssets({ textures }),
	});
}

function workEntity(kind: WorkKind, position: Position): Entity {
	return makeEntity({
		viewer: { userId: "u", user: "u", login: "u", lastSeen: 0 },
		position,
		scale: 2,
		walker: { direction: 1, heading: 0, speed: 90, timer: 10 },
		inventory: createWallet(),
		worker: {
			kind,
			action: WORKS[kind].phases[0].action,
			phaseIndex: 0,
			state: "walking",
			timer: 0,
			speed: 30,
			pointIndices: {},
		},
	});
}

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

function advancesWithoutWrap(frames: number[]): boolean {
	let previous = -1;
	for (const frame of frames) {
		if (frame < previous) return false;
		previous = frame;
	}
	return true;
}

describe("work animation", () => {
	it("plays the cast clip once and holds its last frame until the phase ends", () => {
		const point = makeGameLevel().placePoints.fishing_spot[0];
		const entity = workEntity("fish", { ...point });
		const ctx = renderContext(6, [entity]);
		const work = createWorkSystem(ctx.game);
		const render = createViewerRenderSystem(ctx, () => 0.5);
		const sprite = ctx.render.registry.sprites.get(entity) as AnimatedSprite;

		work(0.016);
		work(0.016);
		expect(entity.worker?.state).toBe("working");

		const frames: number[] = [];
		for (let i = 0; i < 200; i++) {
			work(0.1);
			render(0.1);
			if (entity.worker?.action === "fishCast") {
				frames.push(sprite.currentFrame);
			}
		}

		expect(frames[0]).toBe(0);
		expect(frames[frames.length - 1]).toBe(5);
		expect(advancesWithoutWrap(frames)).toBe(true);
		render.dispose?.();
	});

	it("plays the pull clip once after the cast clip in the same cycle", () => {
		const point = makeGameLevel().placePoints.fishing_spot[0];
		const entity = workEntity("fish", { ...point });
		const ctx = renderContext(6, [entity]);
		const work = createWorkSystem(ctx.game);
		const render = createViewerRenderSystem(ctx, () => 0.5);
		const sprite = ctx.render.registry.sprites.get(entity) as AnimatedSprite;

		work(0.016);
		work(0.016);
		work(WORK_DURATION.fishCast + 1);
		expect(entity.worker?.action).toBe("fishPull");
		work(0.016);
		expect(entity.worker?.state).toBe("working");

		const frames: number[] = [];
		for (let i = 0; i < 250; i++) {
			work(0.1);
			render(0.1);
			if (entity.worker?.action === "fishPull") {
				frames.push(sprite.currentFrame);
			}
		}

		expect(frames[0]).toBe(0);
		expect(frames[frames.length - 1]).toBe(5);
		expect(advancesWithoutWrap(frames)).toBe(true);
		render.dispose?.();
	});

	it("loops a continuous work clip while its phase lasts", () => {
		const point = makeGameLevel().placePoints.tree[0];
		const entity = workEntity("chop", { ...point });
		const ctx = renderContext(6, [entity]);
		const work = createWorkSystem(ctx.game);
		const render = createViewerRenderSystem(ctx, () => 0.5);
		const sprite = ctx.render.registry.sprites.get(entity) as AnimatedSprite;

		work(0.016);
		work(0.016);

		const frames: number[] = [];
		for (let i = 0; i < 30; i++) {
			work(0.1);
			render(0.1);
			frames.push(sprite.currentFrame);
		}

		const wrapped = frames.findIndex(
			(frame, index) => index > 0 && frames[index - 1] === 5 && frame === 0,
		);
		expect(wrapped).toBeGreaterThan(0);
		render.dispose?.();
	});
});
