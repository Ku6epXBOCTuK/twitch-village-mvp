import type { Container } from "pixi.js";
import type { FxParams } from "../fx/types.js";
import type { EffectContext } from "../render-context.js";
import type { EffectTarget, Position } from "../types.js";
import type { Camera } from "./camera.js";

export interface EffectRuntime {
	ctx: EffectContext;
	camera: Camera;
	layer: Container;
	target: EffectTarget;
	params?: FxParams;
	channels: Map<string, number>;
	resources: Map<string, Container>;
}

export interface EffectAction {
	enter?(runtime: EffectRuntime): void;
	update?(dt: number, runtime: EffectRuntime): void;
	exit?(runtime: EffectRuntime): void;
}

export type EffectActionFactory = (runtime: EffectRuntime) => EffectAction;

export interface EffectPhase {
	duration: number;
	actions: readonly EffectActionFactory[];
}

export interface EffectDefinition {
	readonly phases: readonly EffectPhase[];
	readonly ambient?: boolean;
}

export interface EffectRunner {
	play(definition: EffectDefinition, target: EffectTarget): boolean;
	playAt(
		definition: EffectDefinition,
		position: Position,
		params?: FxParams,
	): boolean;
	retarget(definition: EffectDefinition, target: EffectTarget): boolean;
	stop(definition: EffectDefinition): void;
	stopAll(): void;
	isPlaying(definition: EffectDefinition): boolean;
	update(dt: number): void;
	dispose(): void;
}
