import { Container } from "pixi.js";
import type { Position } from "../sim/types.js";
import { createVisualFx, type FxCommand, updateVisualFx } from "./actions.js";
import type { EffectRunner, EffectRunnerDeps } from "./types.js";

interface AmbientFx {
	readonly command: FxCommand;
	readonly layer: Container;
	readonly sprite: ReturnType<typeof createVisualFx>;
	readonly position: Position;
}

export function createEffectRunner(deps: EffectRunnerDeps): EffectRunner {
	const active = new Set<AmbientFx>();

	return {
		playAt(fxId, position, params) {
			const command: FxCommand = { op: "fx", id: fxId, fit: "world" };
			const layer = new Container();
			deps.layers.world.addChild(layer);
			const sprite = createVisualFx(command, deps.viewport.screen, params);
			layer.addChild(sprite.sprite);
			const fx: AmbientFx = {
				command,
				layer,
				sprite,
				position: { ...position },
			};
			active.add(fx);
			updateVisualFx(sprite, command, 0, fx.position);
		},

		stop(fxId) {
			for (const fx of active) {
				if (fx.command.id !== fxId) continue;
				active.delete(fx);
				fx.layer.removeFromParent();
				fx.sprite.destroy();
				fx.layer.destroy();
			}
		},

		update(dt) {
			for (const fx of active) {
				updateVisualFx(fx.sprite, fx.command, dt, fx.position);
			}
		},

		dispose() {
			for (const fx of active) {
				fx.layer.removeFromParent();
				fx.sprite.destroy();
				fx.layer.destroy();
			}
			active.clear();
		},
	};
}
