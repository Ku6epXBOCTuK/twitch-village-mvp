import type { PlaceKind } from "#lib/domain/catalog.ts";
import type { Season } from "#lib/domain/season.ts";
import {
	type AssetPath,
	PLACE_VISUALS as DATA,
	SEASON_PLACE_VISUAL_OVERRIDES as SEASON_DATA,
} from "./manifest.ts";

export interface VisualCrop {
	readonly path: AssetPath;
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
	readonly scale: number;
}

export type VisualFrame = { readonly path: AssetPath } | VisualCrop;

export interface VisualSpec {
	readonly frames: readonly VisualFrame[];
}

export const PLACE_VISUALS = DATA satisfies Record<PlaceKind, VisualSpec>;

export const SEASON_PLACE_VISUAL_OVERRIDES: Record<
	Season,
	Partial<Record<PlaceKind, VisualSpec>>
> = SEASON_DATA;

export const VISUAL_IDS = Object.keys(PLACE_VISUALS) as readonly PlaceKind[];

export function getPlaceVisualSpec(season: Season, id: PlaceKind): VisualSpec {
	return SEASON_PLACE_VISUAL_OVERRIDES[season]?.[id] ?? PLACE_VISUALS[id];
}
