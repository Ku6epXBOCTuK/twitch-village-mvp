import type { World } from "miniplex";
import type { ViewerData, ViewerRecord } from "#lib/domain/viewer-record.js";
import type { LayoutView } from "../sim/layout.js";
import type { GameLevel } from "../sim/level.js";
import type { GameSettings } from "../sim/settings.js";
import type { Entity, Size } from "../sim/types.js";

export interface Clock {
	nowMs(): number;
	nowSec(): number;
}

export interface Rng {
	next(): number;
}

export interface Viewport {
	readonly screen: Readonly<Size>;
	readonly layout: Readonly<LayoutView>;
}

export interface ViewerProfileStore {
	upsert(records: readonly ViewerData[]): void;
	get(userId: string): ViewerRecord | undefined;
}

export interface TextMeasure {
	measure(text: string, fontSize: number): Size;
}

export interface GameRuntime {
	readonly world: World<Entity>;
	readonly clock: Clock;
	readonly rng: Rng;
	readonly viewport: Viewport;
	readonly settings: Readonly<GameSettings>;
	readonly profiles: ViewerProfileStore;
	readonly level: Readonly<GameLevel>;
	readonly text: TextMeasure;
}

export type WorldPort = Pick<GameRuntime, "world">;
export type ClockPort = Pick<GameRuntime, "clock">;
export type RngPort = Pick<GameRuntime, "rng">;
export type ViewportPort = Pick<GameRuntime, "viewport">;
export type ProfilePort = Pick<GameRuntime, "profiles">;
export type SettingsPort = Pick<GameRuntime, "settings">;
export type LevelPort = Pick<GameRuntime, "level">;
export type TextPort = Pick<GameRuntime, "text">;

export type RenderGamePort = WorldPort & ViewportPort & LevelPort;
export type CorePort = WorldPort &
	ClockPort &
	RngPort &
	ViewportPort &
	ProfilePort &
	SettingsPort;
