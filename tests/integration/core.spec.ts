import { type AnimatedSprite, Container, Sprite } from "pixi.js";
import { describe, expect, it } from "vitest";
import { campfireEffect } from "#lib/game/effects/catalog.js";
import { fxModules } from "#lib/game/effects/fx/catalog.js";
import { createRenderContext } from "#lib/game/render/render-context.js";
import { createGameRenderer } from "#lib/game/render/renderer.js";
import {
	createGameRuntime,
	createViewportController,
} from "#lib/game/runtime/context.js";
import {
	BED_POINTS,
	CAMPFIRE_POSITION,
	QUARRY_POINTS,
	WATER_SOURCE_POSITION,
	WORK_CAMPFIRE_DURATION,
	WORK_DURATION,
	WORK_FETCH_WATER_DURATION,
	WORK_WALK_SPEED,
} from "#lib/game/sim/config.js";
import { createGameCore } from "#lib/game/sim/core.js";
import { createLevel } from "#lib/game/sim/level.js";
import { defaultSettings } from "#lib/game/sim/settings.js";
import { createDefaultTerrain } from "#lib/game/sim/tiles/index.js";
import type { Entity } from "#lib/game/sim/types.js";
import { createViewerCommandService } from "#lib/game/sim/viewer-commands.js";
import { createViewerRoster } from "#lib/game/sim/viewer-roster.js";
import { createViewerStateController } from "#lib/game/sim/viewer-state.js";
import { visibleBounds } from "#lib/game/sim/viewport.js";
import { JOB_RECIPES } from "#lib/game/sim/work/recipes.js";
import { createLogicSystems } from "#lib/game/systems/index.js";
import { makeGameAssets } from "#lib/game/testing.js";

function makeLevel() {
	const view = visibleBounds({ width: 800, height: 600 });
	return createLevel(createDefaultTerrain(), {
		x: view.minX,
		y: view.minY,
	});
}

function makeCore() {
	const ctx = createGameRuntime({
		viewport: createViewportController({ width: 800, height: 600 }).view,
		settings: defaultSettings(),
		profiles: { upsert: () => {}, get: () => undefined },
		level: makeLevel(),
		rng: () => 0.5,
		measureText: () => ({ width: 0, height: 0 }),
	});
	const viewerState = createViewerStateController();
	return createGameCore(
		ctx,
		createLogicSystems(ctx),
		createViewerRoster(ctx, viewerState),
		createViewerCommandService(ctx, viewerState),
	);
}

function findViewer(core: ReturnType<typeof makeCore>): Entity {
	const entity = core.world
		.with("viewer")
		.entities.find((candidate) => candidate.viewer?.userId === "u1");
	if (!entity) throw new Error("viewer not found");
	return entity;
}

function stepUntil(
	core: ReturnType<typeof makeCore>,
	check: () => boolean | undefined,
	label: string,
) {
	for (let i = 0; i < 20000 && !check(); i++) core.step(0.016);
	expect(check(), label).toBe(true);
}

describe("work commands", () => {
	it("chops a tree, carries the log to the campfire and looks for another tree", () => {
		const core = makeCore();
		core.joinViewer({ userId: "u1", user: "alice", login: "alice" });
		const entity = findViewer(core);

		core.chop("u1");
		expect(entity.worker?.kind).toBe("chop");
		stepUntil(
			core,
			() => entity.worker?.state === "working",
			"viewer reaches a tree",
		);
		expect(entity.worker?.action).toBe("chop");
		expect(entity.worker?.timer).toBe(WORK_DURATION.chop);
		const firstTreePosition = { ...entity.position };

		stepUntil(
			core,
			() =>
				entity.worker?.action === "idle" && entity.worker.state === "walking",
			"viewer carries the log to the campfire",
		);
		expect(entity.inventory?.items).toEqual({ wood: 1 });
		expect(entity.worker?.carrying).toEqual({ log: 1 });
		expect(entity.walker?.target).toEqual(CAMPFIRE_POSITION);

		stepUntil(
			core,
			() =>
				entity.worker?.action === "idle" && entity.worker.state === "working",
			"viewer waits at the campfire",
		);
		expect(entity.worker?.timer).toBe(WORK_CAMPFIRE_DURATION);

		stepUntil(
			core,
			() =>
				entity.worker?.action === "chop" && entity.worker.state === "walking",
			"viewer selects another tree",
		);
		expect(entity.worker).toBeDefined();
		expect(entity.worker?.carrying).toEqual({});
		expect(entity.position).not.toEqual(firstTreePosition);
		core.cancelJob("u1");
		expect(entity.worker).toBeUndefined();
	});

	it("fetches water before watering a point, then moves to the next one", () => {
		const core = makeCore();
		core.joinViewer({ userId: "u1", user: "alice", login: "alice" });
		const entity = findViewer(core);

		core.plant("u1");
		stepUntil(
			core,
			() => entity.worker?.state === "working",
			"viewer reaches a point",
		);
		expect(entity.worker?.action).toBe("farm");
		expect(entity.worker?.timer).toBe(WORK_DURATION.farm);

		stepUntil(
			core,
			() =>
				entity.worker?.action === "idle" && entity.worker.state === "walking",
			"viewer goes for water",
		);
		expect(entity.walker?.target).toEqual(WATER_SOURCE_POSITION);
		stepUntil(
			core,
			() =>
				entity.worker?.action === "idle" && entity.worker.state === "working",
			"viewer draws water",
		);
		expect(entity.worker?.timer).toBe(WORK_FETCH_WATER_DURATION);

		stepUntil(
			core,
			() =>
				entity.worker?.action === "water" && entity.worker.state === "walking",
			"viewer returns to the same point",
		);
		expect(entity.worker?.carrying).toEqual({ water: 1 });
		expect(entity.walker?.target).toEqual(BED_POINTS[0]);

		stepUntil(
			core,
			() =>
				entity.worker?.action === "water" && entity.worker.state === "working",
			"viewer waters the point",
		);
		expect(entity.worker?.timer).toBe(WORK_DURATION.water);

		stepUntil(
			core,
			() =>
				entity.worker?.action === "farm" && entity.worker.state === "walking",
			"viewer starts the next point",
		);
		expect(entity.worker?.carrying).toEqual({});
		expect(entity.walker?.target).toEqual(BED_POINTS[1]);
	});

	it("keeps mining through several quarry points without awarding resources", () => {
		const core = makeCore();
		core.joinViewer({ userId: "u1", user: "alice", login: "alice" });
		const entity = findViewer(core);

		core.mine("u1");
		stepUntil(
			core,
			() => entity.worker?.state === "working",
			"viewer reaches the quarry",
		);
		expect(entity.worker?.action).toBe("mine");
		expect(entity.worker?.timer).toBe(WORK_DURATION.mine);
		expect(entity.worker?.target).toEqual(QUARRY_POINTS[0]);

		stepUntil(
			core,
			() =>
				entity.walker?.target !== undefined &&
				entity.walker.target !== QUARRY_POINTS[0],
			"viewer moves to the next quarry point",
		);
		expect(entity.worker).toBeDefined();
		expect(entity.walker?.target).toEqual(QUARRY_POINTS[1]);
		expect(entity.inventory?.items).toEqual({});
	});

	it("replaces a job and restores the walking speed on cancel", () => {
		const core = makeCore();
		core.joinViewer({ userId: "u1", user: "alice", login: "alice" });
		const entity = findViewer(core);
		const walkingSpeed = entity.walker?.speed;
		expect(walkingSpeed).toBeDefined();

		core.assignJob("u1", "mine");
		expect(entity.worker?.kind).toBe("mine");
		expect(entity.walker?.speed).toBe(WORK_WALK_SPEED);

		core.plant("u1");
		expect(entity.worker?.kind).toBe("plant");
		expect(entity.worker?.action).toBe(JOB_RECIPES.plant.phases[0].action);

		core.cancelJob("u1");
		expect(entity.worker).toBeUndefined();
		expect(entity.walker?.speed).toBe(walkingSpeed);
	});
});

describe("ambient effects", () => {
	it("animates the campfire spawned through the game core", () => {
		const app = {
			screen: { width: 800, height: 600 },
			stage: new Container(),
			renderer: { render() {} },
		};
		const assets = makeGameAssets();
		const viewport = createViewportController(app.screen);
		const ctx = createGameRuntime({
			viewport: viewport.view,
			settings: defaultSettings(),
			profiles: { upsert: () => {}, get: () => undefined },
			level: makeLevel(),
			measureText: () => ({ width: 0, height: 0 }),
		});
		const renderCtx = createRenderContext(ctx, { app, assets }, viewport);
		const renderer = createGameRenderer(renderCtx);
		const viewerState = createViewerStateController();
		const core = createGameCore(
			ctx,
			createLogicSystems(ctx),
			createViewerRoster(ctx, viewerState),
			createViewerCommandService(ctx, viewerState),
		);

		renderer.spawnEffect(campfireEffect, CAMPFIRE_POSITION);
		core.step(0.5);
		renderer.step(0.5);

		const [frameWidth, frameHeight] = fxModules["fire/campfire"].meta.size ?? [
			64, 64,
		];
		const worldLayer = renderCtx.render.layers.world;
		const sprite = worldLayer.children
			.flatMap((child) =>
				child instanceof Container ? child.children : [child],
			)
			.find(
				(child): child is Sprite =>
					child instanceof Sprite &&
					child.texture.width === frameWidth &&
					child.texture.height === frameHeight,
			);
		expect(sprite).toBeDefined();
		if (!sprite) return;

		const animated = sprite as AnimatedSprite;
		const firstFrame = animated.currentFrame;
		core.step(0.5);
		renderer.step(0.5);

		expect(animated.currentFrame).not.toBe(firstFrame);
		renderer.dispose();
		core.dispose();
	});
});
