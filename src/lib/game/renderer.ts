import { FOCUS_EFFECT_ID } from "./effects/catalog.js";
import type { RenderContext } from "./render-context.js";
import { createRenderSystems } from "./systems/index.js";
import type { System } from "./systems/types.js";
import type { Effect, Position } from "./types.js";
import { findViewer } from "./viewers.js";

export interface GameRenderer {
	readonly systems: readonly System[];
	spawnEffect(effect: Effect, position: Position): void;
	focusViewer(userId: string): void;
	dispose(): void;
}

export function createGameRenderer(ctx: RenderContext): GameRenderer {
	const systems = createRenderSystems(ctx);

	return {
		systems,

		spawnEffect(effect, position) {
			ctx.effects.playAt(effect.id, position, effect);
		},

		focusViewer(userId) {
			const target = findViewer(ctx.world, userId);
			if (!target?.position) return;
			ctx.effects.play(FOCUS_EFFECT_ID, target);
		},

		dispose() {
			ctx.effects.dispose();
			ctx.worldLayer.removeFromParent();
			ctx.worldLayer.destroy({ children: false });
		},
	};
}
