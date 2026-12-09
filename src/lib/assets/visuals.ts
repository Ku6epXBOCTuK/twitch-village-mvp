import type { PlaceKind } from "#lib/domain/catalog.ts";
import { type AssetPath, PLACE_VISUALS as DATA } from "./manifest.ts";

export interface VisualCrop {
	readonly path: AssetPath;
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

export type VisualFrame = { readonly path: AssetPath } | VisualCrop;

export interface VisualSpec {
	readonly frames: readonly VisualFrame[];
}

export const PLACE_VISUALS = DATA satisfies Record<PlaceKind, VisualSpec>;

export const VISUAL_IDS = Object.keys(PLACE_VISUALS) as readonly PlaceKind[];

export const VISUAL_PATHS = [
	...new Set(
		VISUAL_IDS.flatMap((id) =>
			PLACE_VISUALS[id].frames.map((frame) => frame.path),
		),
	),
] as readonly AssetPath[];
