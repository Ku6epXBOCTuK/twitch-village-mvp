import { World } from "miniplex";
import type { GameLevel } from "../sim/level.js";
import type { GameSettings } from "../sim/settings.js";
import type { Entity, Size } from "../sim/types.js";
import type {
	Clock,
	GameRuntime,
	Rng,
	TextMeasure,
	ViewerProfileStore,
	Viewport,
} from "./ports.js";

export interface GameRuntimeOptions {
	viewport: Viewport;
	settings: Readonly<GameSettings>;
	profiles: ViewerProfileStore;
	level: GameLevel;
	nowMs?: () => number;
	nowSec?: () => number;
	rng?: () => number;
	measureText: (text: string, fontSize: number) => Size;
}

function createClock(nowMs: () => number, nowSec: () => number): Clock {
	return {
		nowMs,
		nowSec,
	};
}

function createRng(next: () => number): Rng {
	return { next };
}

function createTextMeasure(
	measure: (text: string, fontSize: number) => Size,
): TextMeasure {
	return { measure };
}

export function createGameRuntime(options: GameRuntimeOptions): GameRuntime {
	const nowMs = options.nowMs ?? Date.now;
	const nowSec = options.nowSec ?? (() => nowMs() / 1000);

	return {
		world: new World<Entity>(),
		clock: createClock(nowMs, nowSec),
		rng: createRng(options.rng ?? Math.random),
		viewport: options.viewport,
		settings: options.settings,
		profiles: options.profiles,
		level: options.level,
		text: createTextMeasure(options.measureText),
	};
}
