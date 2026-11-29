import { World } from "miniplex";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { GameLevel } from "./level.js";
import {
	type GameSettings,
	type GameSettingsOverrides,
	resolveSettings,
} from "./settings.js";
import type { Entity, Size } from "./types.js";

export interface ProfileWriter {
	upsert(records: readonly ViewerRecord[]): void;
}

export interface GameContextOptions {
	screen: Size;
	settings?: GameSettingsOverrides;
	profiles: ProfileWriter;
	level: GameLevel;
	now?: () => number;
	rng?: () => number;
	measureText: (text: string, fontSize: number) => Size;
}

export interface GameContext {
	world: World<Entity>;
	screen: Size;
	settings: GameSettings;
	readonly profiles: ProfileWriter;
	readonly level: GameLevel;
	now(): number;
	rng(): number;
	measureText(text: string, fontSize: number): Size;
}

export function createGameContext(options: GameContextOptions): GameContext {
	return {
		world: new World<Entity>(),
		screen: options.screen,
		settings: resolveSettings(options.settings),
		profiles: options.profiles,
		level: options.level,
		now: options.now ?? Date.now,
		rng: options.rng ?? Math.random,
		measureText: options.measureText,
	};
}
