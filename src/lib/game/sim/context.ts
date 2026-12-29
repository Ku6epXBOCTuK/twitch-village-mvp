import { World } from "miniplex";
import type { Size } from "#lib/domain/geometry.js";
import type {
	Clock,
	ClockPort,
	ProfilePort,
	Rng,
	RngPort,
	RuntimeInfra,
	TextMeasure,
	ViewerProfileStore,
	Viewport,
	ViewportPort,
} from "../runtime/ports.js";
import type { GameLevel } from "./level.js";
import { ensureSeason } from "./season.js";
import type { GameSettings } from "./settings.js";
import type { Entity } from "./types.js";

export type {
	Clock,
	ClockPort,
	ProfilePort,
	Rng,
	RngPort,
	RuntimeInfra,
	TextMeasure,
	TextPort,
	ViewerProfileStore,
	Viewport,
	ViewportPort,
} from "../runtime/ports.js";

export interface GameRuntime extends RuntimeInfra {
	readonly world: World<Entity>;
	readonly settings: Readonly<GameSettings>;
	readonly level: Readonly<GameLevel>;
}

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

	const world = new World<Entity>();
	ensureSeason(world);

	return {
		world,
		clock: createClock(nowMs, nowSec),
		rng: createRng(options.rng ?? Math.random),
		viewport: options.viewport,
		settings: options.settings,
		profiles: options.profiles,
		level: options.level,
		text: createTextMeasure(options.measureText),
	};
}

export type WorldPort = Pick<GameRuntime, "world">;
export type LevelPort = Pick<GameRuntime, "level">;
export type SettingsPort = Pick<GameRuntime, "settings">;

export type RenderGamePort = WorldPort & ViewportPort & LevelPort;
export type CorePort = WorldPort &
	LevelPort &
	ClockPort &
	RngPort &
	ViewportPort &
	ProfilePort &
	SettingsPort;
