import { Container } from "pixi.js";
import type { FxParams } from "../fx/types.js";
import { anchorEntity } from "../geometry.js";
import type { EffectContext } from "../render-context.js";
import type { EffectTarget, Entity } from "../types.js";
import { createCamera } from "./camera.js";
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
	ambient: boolean;
	phases: ActivePhase[];
	phaseIndex: number;
	elapsed: number;
	tracked?: Entity;
	runtime: EffectRuntime;
}

export function createEffectRunner(ctx: EffectContext): EffectRunner {
	const camera = createCamera(ctx);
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

	function resetCameraWhenIdle() {
		if ([...active.values()].every((effect) => effect.ambient)) camera.reset();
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
			ctx,
			camera,
			layer,
			target,
			params,
			channels: new Map(),
			resources: new Map(),
		};
		const effect: ActiveEffect = {
			ambient: definition.ambient === true,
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

	function retarget(
		definition: EffectDefinition,
		target: EffectTarget,
	): boolean {
		const effect = active.get(definition);
		if (!effect) return start(definition, target, target, ctx.app.stage);
		exitPhase(effect);
		effect.runtime.target = target;
		effect.tracked = target;
		effect.phaseIndex = 0;
		effect.elapsed = 0;
		enterPhase(effect);
		return true;
	}

	function clear() {
		for (const effect of active.values()) cancel(effect);
		active.clear();
		resetCameraWhenIdle();
	}

	return {
		play(definition, target) {
			if (!definition.phases.length || active.has(definition)) return false;
			return start(definition, target, target, ctx.app.stage);
		},

		playAt(definition, position, params) {
			if (!definition.phases.length || active.has(definition)) return false;
			return start(
				definition,
				anchorEntity(position),
				undefined,
				ctx.worldLayer,
				params,
			);
		},

		retarget,

		stop(definition) {
			const effect = active.get(definition);
			if (!effect) return;
			cancel(effect);
			active.delete(definition);
			resetCameraWhenIdle();
		},

		stopAll: clear,

		isPlaying(definition) {
			return active.has(definition);
		},

		update(dt) {
			camera.update(dt);
			for (const [definition, effect] of active) {
				if (effect.tracked && !ctx.world.entities.includes(effect.tracked)) {
					cancel(effect);
					active.delete(definition);
					resetCameraWhenIdle();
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
				resetCameraWhenIdle();
			}
			camera.apply();
		},

		dispose: clear,
	};
}
