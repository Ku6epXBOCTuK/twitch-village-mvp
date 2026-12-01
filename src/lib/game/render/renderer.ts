import { focusViewerEffect } from "../effects/catalog.js";
import type { EffectDefinition } from "../effects/types.js";
import type { FxParams } from "../effects/fx/types.js";
import { disposeRenderLayers, type RenderContext } from "./render-context.js";
import { createRenderSystems } from "./systems/index.js";
import type { Position } from "../sim/types.js";
import { findViewer } from "../sim/viewers.js";

export interface GameRenderer {
	step(dt: number): void;
	spawnEffect(
		definition: EffectDefinition,
		position: Position,
		params?: FxParams,
	): void;
	focusViewer(userId: string): void;
	dispose(): void;
}

export function createGameRenderer(ctx: RenderContext): GameRenderer {
	const systems = createRenderSystems(ctx);

	return {
		step(dt) {
			for (const system of systems) system(dt);
		},

		spawnEffect(definition, position, params) {
			ctx.render.effects.playAt(definition, position, params);
		},

		focusViewer(userId) {
			const target = findViewer(ctx.game.world, userId);
			if (!target) return;
			if (ctx.render.effects.isPlaying(focusViewerEffect)) {
				ctx.render.effects.stop(focusViewerEffect);
			}
			ctx.render.effects.play(focusViewerEffect, target);
		},

		dispose() {
			for (const system of systems) system.dispose?.();
			ctx.render.effects.dispose();
			disposeRenderLayers(ctx);
		},
	};
}
