import { Container } from "pixi.js";
import type { FxParams } from "../fx/types.js";
import { anchorEntity } from "../geometry.js";
import type { RenderContext } from "../render-context.js";
import type { EffectTarget, Entity } from "../types.js";
import type {
	EffectAction,
	EffectDefinition,
	EffectRunner,
	EffectRuntime,
} from "./types.js";

interface ActivePhase {
	duration: number;
	actions: EffectAction[];
}

interface ActiveEffect {
	phases: ActivePhase[];
	phaseIndex: number;
	elapsed: number;
	tracked?: Entity;
	runtime: EffectRuntime;
}

export function createEffectRunner(ctx: RenderContext): EffectRunner {
	const active = new Map<EffectDefinition, ActiveEffect>();

	const phaseOf = (effect: ActiveEffect) => effect.phases[effect.phaseIndex];

	function enterPhase(effect: ActiveEffect) {
		for (const action of phaseOf(effect).actions) {
			action.enter?.(effect.runtime);
		}
	}

	function exitPhase(effect: ActiveEffect) {
		for (const action of phaseOf(effect).actions) {
			action.exit?.(effect.runtime);
		}
	}

	function removeLayer(effect: ActiveEffect) {
		effect.runtime.layer.removeFromParent();
		effect.runtime.layer.destroy({ children: true });
	}

	function cancel(effect: ActiveEffect) {
		exitPhase(effect);
		removeLayer(effect);
	}

	function start(
		definition: EffectDefinition,
		target: EffectTarget,
		tracked: Entity | undefined,
		parent: Container,
		params?: FxParams,
	) {
		const layer = new Container();
		parent.addChild(layer);
		const runtime: EffectRuntime = {
			read: {
				world: ctx.game.world,
				viewport: ctx.game.viewport,
				camera: ctx.render.camera.camera,
				registry: ctx.render.registry,
			},
			commands: {
				requestFocus(focusTarget) {
					ctx.game.world.add({ focusRequest: { target: focusTarget } });
				},
			},
			layer,
			target,
			params,
			channels: new Map(),
			resources: new Map(),
		};
		const effect: ActiveEffect = {
			phases: definition.phases.map((phase) => ({
				duration: phase.duration,
				actions: phase.actions.map((create) => create(runtime)),
			})),
			phaseIndex: 0,
			elapsed: 0,
			tracked,
			runtime,
		};
		active.set(definition, effect);
		enterPhase(effect);
		return true;
	}

	function clear() {
		for (const effect of active.values()) cancel(effect);
		active.clear();
	}

	return {
		play(definition, target) {
			if (!definition.phases.length || active.has(definition)) return false;
			return start(definition, target, target, ctx.render.layers.window);
		},

		playAt(definition, position, params) {
			if (!definition.phases.length || active.has(definition)) return false;
			return start(
				definition,
				anchorEntity(position),
				undefined,
				ctx.render.layers.world,
				params,
			);
		},

		stop(definition) {
			const effect = active.get(definition);
			if (!effect) return;
			cancel(effect);
			active.delete(definition);
		},

		stopAll: clear,

		isPlaying(definition) {
			return active.has(definition);
		},

		update(dt) {
			for (const [definition, effect] of active) {
				if (
					effect.tracked &&
					!ctx.game.world.entities.includes(effect.tracked)
				) {
					cancel(effect);
					active.delete(definition);
					continue;
				}

				const phase = phaseOf(effect);
				for (const action of phase.actions) {
					action.update?.(dt, effect.runtime);
				}

				effect.elapsed += dt;
				if (effect.elapsed < phase.duration) continue;

				exitPhase(effect);
				effect.elapsed -= phase.duration;
				effect.phaseIndex++;
				if (effect.phaseIndex < effect.phases.length) {
					enterPhase(effect);
					continue;
				}
				removeLayer(effect);
				active.delete(definition);
			}
		},

		dispose: clear,
	};
}
