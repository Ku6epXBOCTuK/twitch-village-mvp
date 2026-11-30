import {
	type AnimatedSprite,
	type Application,
	type BitmapText,
	Container,
} from "pixi.js";
import type { GameAssets } from "./assets.js";
import { ensureCamera } from "./camera.js";
import type { GameContext } from "./context.js";
import { createEffectRunner } from "./effects/runner.js";
import type { EffectRunner } from "./effects/types.js";
import type { CameraEntity, Entity } from "./types.js";

export interface RenderApp {
	stage: Container;
	renderer: Pick<Application["renderer"], "render">;
}

export interface RenderRegistry {
	sprites: WeakMap<Entity, AnimatedSprite>;
	labels: WeakMap<Entity, BitmapText>;
}

export function createRenderRegistry(): RenderRegistry {
	return { sprites: new WeakMap(), labels: new WeakMap() };
}

export interface EffectContext extends GameContext {
	app: Pick<RenderApp, "stage">;
	worldLayer: Container;
	registry: RenderRegistry;
	camera: CameraEntity;
}

export interface RenderContext extends EffectContext {
	app: RenderApp;
	assets: GameAssets;
	effects: EffectRunner;
}

export interface GameRenderPort {
	app: RenderApp;
	assets: GameAssets;
}

export function createRenderContext(
	ctx: GameContext,
	render: GameRenderPort,
): RenderContext {
	const worldLayer = new Container();
	render.app.stage.addChild(worldLayer);
	const effectCtx: EffectContext = {
		...ctx,
		app: render.app,
		worldLayer,
		registry: createRenderRegistry(),
		camera: ensureCamera(ctx),
	};
	const effects = createEffectRunner(effectCtx);
	return {
		...effectCtx,
		app: render.app,
		assets: render.assets,
		effects,
	};
}
