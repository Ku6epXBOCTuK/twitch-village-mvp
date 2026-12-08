import type { FxParams } from "../effects/fx/types.js";
import type { FxId } from "../runtime/visual-command.js";
import type { Position } from "../sim/types.js";
import { disposeRenderLayers, type RenderContext } from "./render-context.js";
import { createRenderSystems } from "./systems/index.js";

export interface GameRenderer {
	step(dt: number): void;
	spawnEffect(fx: FxId, position: Position, params?: FxParams): void;
	dispose(): void;
}

export function createGameRenderer(ctx: RenderContext): GameRenderer {
	const systems = createRenderSystems(ctx);

	return {
		step(dt) {
			for (const system of systems) system(dt);
		},

		spawnEffect(fx, position, params) {
			ctx.render.effects.playAt(fx, position, params);
		},

		dispose() {
			for (const system of systems) system.dispose?.();
			ctx.render.effects.dispose();
			disposeRenderLayers(ctx);
		},
	};
}
