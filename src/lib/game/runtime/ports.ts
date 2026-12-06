import type { Size } from "#lib/domain/geometry.js";
import type { ViewerData, ViewerRecord } from "#lib/domain/viewer-record.js";
import type { LayoutView } from "./layout.js";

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

export interface RuntimeInfra {
	readonly clock: Clock;
	readonly rng: Rng;
	readonly viewport: Viewport;
	readonly profiles: ViewerProfileStore;
	readonly text: TextMeasure;
}

export type ClockPort = Pick<RuntimeInfra, "clock">;
export type RngPort = Pick<RuntimeInfra, "rng">;
export type ViewportPort = Pick<RuntimeInfra, "viewport">;
export type ProfilePort = Pick<RuntimeInfra, "profiles">;
export type TextPort = Pick<RuntimeInfra, "text">;
