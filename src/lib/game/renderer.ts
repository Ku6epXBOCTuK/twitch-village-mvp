import { focusViewerEffect } from "./effects/catalog.js";
import type { EffectDefinition } from "./effects/types.js";
import type { FxParams } from "./fx/types.js";
import type { RenderContext } from "./render-context.js";
import { createRenderSystems } from "./systems/index.js";
import type { System } from "./systems/types.js";
import type { Position } from "./types.js";
import { findViewer } from "./viewers.js";

export interface GameRenderer {
	readonly systems: readonly System[];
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
		systems,

		spawnEffect(definition, position, params) {
			ctx.effects.playAt(definition, position, params);
		},

		focusViewer(userId) {
			const target = findViewer(ctx.world, userId);
			if (!target) return;
			if (ctx.effects.isPlaying(focusViewerEffect)) {
				ctx.effects.stop(focusViewerEffect);
			}
			ctx.effects.play(focusViewerEffect, target);
		},

		dispose() {
			ctx.effects.dispose();
			ctx.worldLayer.removeFromParent();
			ctx.worldLayer.destroy({ children: false });
		},
	};
}
