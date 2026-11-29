import { World } from "miniplex";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { ViewerStore } from "#lib/features/persistence/index.js";
import type { GameLevel } from "./level.js";
import { defaultSettings, type GameSettings } from "./settings.js";
import type { Entity, Size } from "./types.js";

export interface GameContextOptions {
	screen: Size;
	settings?: GameSettings;
	viewerStore: ViewerStore;
	level: GameLevel;
	now?: () => number;
	rng?: () => number;
	measureText: (text: string, fontSize: number) => Size;
}

export interface GameContext {
	world: World<Entity>;
	screen: Size;
	settings: GameSettings;
	viewerStore: ViewerStore;
	viewersDirty: boolean;
	viewerProfiles: Map<string, ViewerRecord>;
	readonly level: GameLevel;
	now(): number;
	rng(): number;
	measureText(text: string, fontSize: number): Size;
}

export function createGameContext(options: GameContextOptions): GameContext {
	return {
		world: new World<Entity>(),
		screen: options.screen,
		settings: options.settings ?? defaultSettings(),
		viewerStore: options.viewerStore,
		viewersDirty: false,
		viewerProfiles: new Map<string, ViewerRecord>(),
		level: options.level,
		now: options.now ?? Date.now,
		rng: options.rng ?? Math.random,
		measureText: options.measureText,
	};
}
