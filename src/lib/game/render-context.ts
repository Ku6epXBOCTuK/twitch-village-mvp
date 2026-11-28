import { type Application, Container } from "pixi.js";
import type { GameAssets } from "./assets.js";
import type { GameContext } from "./context.js";
import { createEffectRunner } from "./effects/runner.js";
import type { EffectRunner } from "./effects/types.js";

export interface RenderApp {
	stage: Container;
	renderer: Pick<Application["renderer"], "render">;
}

export interface EffectContext extends GameContext {
	app: Pick<RenderApp, "stage">;
	worldLayer: Container;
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
	const effectCtx: EffectContext = { ...ctx, app: render.app, worldLayer };
	const effects = createEffectRunner(effectCtx);
	return {
		...effectCtx,
		app: render.app,
		assets: render.assets,
		effects,
	};
}
