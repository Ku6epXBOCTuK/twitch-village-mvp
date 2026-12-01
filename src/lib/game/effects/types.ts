import type { Container } from "pixi.js";
import type { World } from "miniplex";
import type { FxParams } from "./fx/types.js";
import type { RenderRegistry } from "../render/registry.js";
import type { Viewport } from "../runtime/ports.js";
import type {
	CameraState,
	EffectTarget,
	Entity,
	Position,
} from "../sim/types.js";

export interface EffectReadPorts {
	readonly world: World<Entity>;
	readonly viewport: Viewport;
	readonly camera: CameraState;
	readonly registry: RenderRegistry;
}

export interface EffectCommands {
	requestFocus(target: EffectTarget): void;
}

export interface EffectRuntime {
	readonly read: EffectReadPorts;
	readonly commands: EffectCommands;
	readonly layer: Container;
	readonly target: EffectTarget;
	readonly params?: FxParams;
	readonly channels: Map<string, number>;
	readonly resources: Map<string, Container>;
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
}

export interface EffectRunnerDeps {
	readonly world: World<Entity>;
	readonly viewport: Viewport;
	readonly camera: CameraState;
	readonly registry: RenderRegistry;
	readonly layers: {
		readonly window: Container;
		readonly world: Container;
	};
}

export interface EffectRunner {
	play(definition: EffectDefinition, target: EffectTarget): boolean;
	playAt(
		definition: EffectDefinition,
		position: Position,
		params?: FxParams,
	): boolean;
	stop(definition: EffectDefinition): void;
	stopAll(): void;
	isPlaying(definition: EffectDefinition): boolean;
	update(dt: number): void;
	dispose(): void;
}
