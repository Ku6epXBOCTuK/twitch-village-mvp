import type { Container } from "pixi.js";
import type { Viewport } from "../runtime/ports.js";
import type { FxId } from "../runtime/visual-command.js";
import type { Position } from "../sim/types.js";
import type { FxParams } from "./fx/types.js";

export interface EffectRunnerDeps {
	readonly viewport: Viewport;
	readonly layers: {
		readonly world: Container;
	};
}

export interface EffectRunner {
	playAt(fxId: FxId, position: Position, params?: FxParams): void;
	stop(fxId: FxId): void;
	update(dt: number): void;
	dispose(): void;
}
