import { World } from "miniplex";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import { createLayout, type WidgetLayout } from "./layout.js";
import type { GameLevel } from "./level.js";
import {
	type GameSettings,
	type GameSettingsOverrides,
	resolveSettings,
} from "./settings.js";
import type { Entity, Size } from "./types.js";

export interface ProfileWriter {
	upsert(records: readonly ViewerRecord[]): void;
	get(userId: string): ViewerRecord | undefined;
}

export interface GameContextOptions {
	screen: Size;
	layout?: WidgetLayout;
	settings?: GameSettingsOverrides;
	profiles: ProfileWriter;
	level: GameLevel;
	now?: () => number;
	seconds?: () => number;
	rng?: () => number;
	measureText: (text: string, fontSize: number) => Size;
}

export interface GameContext {
	world: World<Entity>;
	screen: Size;
	layout: WidgetLayout;
	settings: GameSettings;
	readonly profiles: ProfileWriter;
	readonly level: GameLevel;
	now(): number;
	seconds(): number;
	rng(): number;
	measureText(text: string, fontSize: number): Size;
}

export function createGameContext(options: GameContextOptions): GameContext {
	const now = options.now ?? Date.now;
	return {
		world: new World<Entity>(),
		screen: options.screen,
		layout: options.layout ?? createLayout(options.screen),
		settings: resolveSettings(options.settings),
		profiles: options.profiles,
		level: options.level,
		now,
		seconds: options.seconds ?? (() => now() / 1000),
		rng: options.rng ?? Math.random,
		measureText: options.measureText,
	};
}
