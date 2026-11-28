import { World } from "miniplex";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { ViewerStore } from "#lib/features/persistence/index.js";
import { defaultSettings, type GameSettings } from "./settings.js";
import { type ForestTree, generateForest } from "./tiles/forest.js";
import { generateMap } from "./tiles/index.js";
import type { Entity, Size } from "./types.js";
import { visibleBounds } from "./viewport.js";

export interface GameContextOptions {
	screen: Size;
	settings?: GameSettings;
	viewerStore: ViewerStore;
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
	forest: ForestTree[];
	now(): number;
	rng(): number;
	measureText(text: string, fontSize: number): Size;
}

export function createGameContext(options: GameContextOptions): GameContext {
	const view = visibleBounds(options.screen);
	return {
		world: new World<Entity>(),
		screen: options.screen,
		settings: options.settings ?? defaultSettings(),
		viewerStore: options.viewerStore,
		viewersDirty: false,
		viewerProfiles: new Map<string, ViewerRecord>(),
		forest: generateForest(generateMap(), {
			x: view.minX,
			y: view.minY,
		}),
		now: options.now ?? Date.now,
		rng: options.rng ?? Math.random,
		measureText: options.measureText,
	};
}
