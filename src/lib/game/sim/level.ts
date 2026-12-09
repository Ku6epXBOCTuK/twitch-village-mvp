import {
	PLACE_KINDS,
	PLACE_SPECS,
	type PlaceKind,
} from "#lib/domain/catalog.js";
import type { TerrainGrid } from "#lib/domain/tiles.js";
import { MAP_BORDER_PX } from "./config.js";
import { generatePlaces, type PlaceInstance } from "./places.js";
import type { Position } from "./types.js";

export {
	CAMPFIRE_POSITION as DEFAULT_CAMPFIRE_POSITION,
	KITCHEN_POSITION as DEFAULT_KITCHEN_POSITION,
} from "./config.js";

export interface LevelParts {
	readonly terrain: TerrainGrid;
	readonly places: readonly PlaceInstance[];
}

export interface GameLevel {
	readonly terrain: TerrainGrid;
	readonly places: readonly PlaceInstance[];
	readonly placePoints: Record<PlaceKind, readonly Position[]>;
	readonly home?: Position;
}

function placePointsOf(
	places: readonly PlaceInstance[],
): Record<PlaceKind, readonly Position[]> {
	const points = Object.fromEntries(
		PLACE_KINDS.map((kind) => [kind, [] as Position[]]),
	) as Record<PlaceKind, Position[]>;
	for (const place of places) points[place.kind].push(place.position);
	return points;
}

export function buildLevel(parts: LevelParts): GameLevel {
	const home = parts.places.find((place) =>
		PLACE_SPECS[place.kind].produces.some(
			(stack) => stack.resource === "stamina",
		),
	)?.position;
	return {
		terrain: parts.terrain,
		places: parts.places,
		placePoints: placePointsOf(parts.places),
		home,
	};
}

export function createLevel(terrain: TerrainGrid, origin: Position): GameLevel {
	return buildLevel({
		terrain,
		places: generatePlaces(terrain, origin),
	});
}

export const DEFAULT_LEVEL_ORIGIN: Position = {
	x: MAP_BORDER_PX,
	y: MAP_BORDER_PX,
};
