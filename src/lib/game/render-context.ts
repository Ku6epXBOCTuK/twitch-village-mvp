import {
	type AnimatedSprite,
	type Application,
	type BitmapText,
	Container,
	Graphics,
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
	contentLayer: Container;
	worldLayer: Container;
	spotlightLayer: Container;
	windowLayer: Container;
	contentMask: Graphics;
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

export function syncLayoutLayers(ctx: EffectContext): void {
	const { layout } = ctx;
	const content = layout.content;
	ctx.contentLayer.x = layout.offset.x;
	ctx.contentLayer.y = layout.offset.y;
	ctx.contentMask.clear();
	ctx.contentMask
		.rect(content.x, content.y, content.width, content.height)
		.fill(0xffffff);
}

export function createRenderContext(
	ctx: GameContext,
	render: GameRenderPort,
): RenderContext {
	const contentMask = new Graphics();
	const contentLayer = new Container();
	const worldLayer = new Container();
	const spotlightLayer = new Container();
	const windowLayer = new Container();
	contentLayer.addChild(worldLayer);
	contentLayer.mask = contentMask;
	render.app.stage.addChild(contentLayer);
	render.app.stage.addChild(spotlightLayer);
	render.app.stage.addChild(windowLayer);
	const effectCtx: EffectContext = {
		...ctx,
		app: render.app,
		contentLayer,
		worldLayer,
		spotlightLayer,
		windowLayer,
		contentMask,
		registry: createRenderRegistry(),
		camera: ensureCamera(ctx),
	};
	syncLayoutLayers(effectCtx);
	const effects = createEffectRunner(effectCtx);
	return {
		...effectCtx,
		app: render.app,
		assets: render.assets,
		effects,
	};
}

export function disposeRenderLayers(ctx: EffectContext): void {
	ctx.contentLayer.mask = null;
	ctx.contentLayer.removeFromParent();
	ctx.contentLayer.destroy({ children: true });
	ctx.spotlightLayer.removeFromParent();
	ctx.spotlightLayer.destroy({ children: true });
	ctx.windowLayer.removeFromParent();
	ctx.windowLayer.destroy({ children: true });
	ctx.contentMask.removeFromParent();
	ctx.contentMask.destroy();
}
