import { Container } from "pixi.js";
import { anchorEntity } from "../sim/geometry.js";
import type { EffectTarget, Entity } from "../sim/types.js";
import type { FxParams } from "./fx/types.js";
import type {
	EffectAction,
	EffectDefinition,
	EffectRunner,
	EffectRunnerDeps,
	EffectRuntime,
} from "./types.js";

interface ActivePhase {
	duration: number;
	actions: EffectAction[];
}

interface ActiveEffect {
	readonly definition: EffectDefinition;
	phases: ActivePhase[];
	phaseIndex: number;
	elapsed: number;
	tracked?: Entity;
	runtime: EffectRuntime;
}

export function createEffectRunner(deps: EffectRunnerDeps): EffectRunner {
	const active = new Set<ActiveEffect>();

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
		active.delete(effect);
	}

	function supersede(definition: EffectDefinition) {
		if (definition.playback !== "exclusive") return;
		for (const effect of [...active]) {
			if (effect.definition === definition) cancel(effect);
		}
	}

	function start(
		definition: EffectDefinition,
		target: EffectTarget,
		tracked: Entity | undefined,
		parent: Container,
		params?: FxParams,
	) {
		supersede(definition);
		const layer = new Container();
		parent.addChild(layer);
		const runtime: EffectRuntime = {
			read: {
				world: deps.world,
				viewport: deps.viewport,
				camera: deps.camera,
				registry: deps.registry,
			},
			commands: {
				requestFocus(focusTarget) {
					deps.world.add({ focusRequest: { target: focusTarget } });
				},
			},
			layer,
			target,
			params,
			channels: new Map(),
			resources: new Map(),
		};
		const effect: ActiveEffect = {
			definition,
			phases: definition.phases.map((phase) => ({
				duration: phase.duration,
				actions: phase.actions.map((create) => create(runtime)),
			})),
			phaseIndex: 0,
			elapsed: 0,
			tracked,
			runtime,
		};
		active.add(effect);
		enterPhase(effect);
	}

	function clear() {
		for (const effect of [...active]) cancel(effect);
	}

	return {
		play(definition, target) {
			if (!definition.phases.length) return;
			start(definition, target, target, deps.layers.window);
		},

		playAt(definition, position, params) {
			if (!definition.phases.length) return;
			start(
				definition,
				anchorEntity(position),
				undefined,
				deps.layers.world,
				params,
			);
		},

		update(dt) {
			for (const effect of [...active]) {
				if (effect.tracked && !deps.world.entities.includes(effect.tracked)) {
					cancel(effect);
					continue;
				}

				const phase = phaseOf(effect);
				for (const action of phase.actions) {
					action.update?.(dt, effect.runtime);
				}

				effect.elapsed += dt;
				if (effect.elapsed < phase.duration) continue;

				if (effect.phaseIndex + 1 >= effect.phases.length) {
					cancel(effect);
					continue;
				}
				exitPhase(effect);
				effect.elapsed -= phase.duration;
				effect.phaseIndex++;
				enterPhase(effect);
			}
		},

		dispose: clear,
	};
}
