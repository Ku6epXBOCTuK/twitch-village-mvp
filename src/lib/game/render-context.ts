import {
	type AnimatedSprite,
	type Application,
	type BitmapText,
	Container,
	Graphics,
} from "pixi.js";
import type { GameAssets } from "./assets.js";
import { ensureCamera } from "./camera.js";
import type { GameRuntime } from "./context.js";
import { createEffectRunner } from "./effects/runner.js";
import type { EffectRunner } from "./effects/types.js";
import type { Viewport } from "./runtime/ports.js";
import type { ViewportController } from "./runtime/viewport-controller.js";
import type { CameraEntity, Entity } from "./types.js";

export interface RenderApp {
	stage: Container;
	renderer: Pick<Application["renderer"], "render">;
}

export interface RenderRegistry {
	sprites: WeakMap<Entity, AnimatedSprite>;
	labels: WeakMap<Entity, BitmapText>;
}

export interface RenderLayers {
	content: Container;
	world: Container;
	spotlight: Container;
	window: Container;
	mask: Graphics;
}

export interface RenderRuntime {
	app: RenderApp;
	assets: GameAssets;
	layers: RenderLayers;
	registry: RenderRegistry;
	camera: CameraEntity;
	effects: EffectRunner;
}

export interface RenderContext {
	game: GameRuntime;
	render: RenderRuntime;
}

export interface GameRenderPort {
	app: RenderApp;
	assets: GameAssets;
}

export function createRenderRegistry(): RenderRegistry {
	return { sprites: new WeakMap(), labels: new WeakMap() };
}

function syncLayoutLayers(layers: RenderLayers, viewport: Viewport): void {
	const { layout } = viewport;
	const content = layout.content;
	layers.content.x = layout.offset.x;
	layers.content.y = layout.offset.y;
	layers.mask.clear();
	layers.mask
		.rect(content.x, content.y, content.width, content.height)
		.fill(0xffffff);
}

const viewportSubscriptions = new WeakMap<RenderContext, () => void>();

export function createRenderContext(
	game: GameRuntime,
	renderPort: GameRenderPort,
	viewport?: ViewportController,
): RenderContext {
	const mask = new Graphics();
	const content = new Container();
	const world = new Container();
	const spotlight = new Container();
	const window = new Container();
	content.addChild(world);
	content.mask = mask;
	renderPort.app.stage.addChild(content);
	renderPort.app.stage.addChild(spotlight);
	renderPort.app.stage.addChild(window);

	const layers: RenderLayers = { content, world, spotlight, window, mask };
	const camera = ensureCamera(game);
	const ctx: RenderContext = {
		game,
		render: {
			app: renderPort.app,
			assets: renderPort.assets,
			layers,
			registry: createRenderRegistry(),
			camera,
			effects: undefined as unknown as EffectRunner,
		},
	};
	ctx.render.effects = createEffectRunner(ctx);
	syncLayoutLayers(layers, game.viewport);
	if (viewport) {
		viewportSubscriptions.set(
			ctx,
			viewport.subscribe((view) => syncLayoutLayers(layers, view)),
		);
	}
	return ctx;
}

export function disposeRenderLayers(ctx: RenderContext): void {
	viewportSubscriptions.get(ctx)?.();
	viewportSubscriptions.delete(ctx);
	const { layers } = ctx.render;
	layers.content.mask = null;
	for (const layer of [layers.world, layers.spotlight, layers.window]) {
		for (const child of layer.removeChildren()) {
			if (!child.destroyed) child.destroy({ children: true });
		}
		layer.removeFromParent();
		layer.destroy({ children: false });
	}
	layers.content.removeFromParent();
	layers.content.destroy({ children: false });
	layers.mask.removeFromParent();
	layers.mask.destroy();
}
