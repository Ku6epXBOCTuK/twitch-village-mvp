import { WATER_SOURCE_POSITION } from "./config.js";
import { type ForestTree, generateForest } from "./tiles/forest.js";
import type { TerrainGrid } from "./tiles/types.js";
import type { Position, ResourceSourceInstance } from "./types.js";

export interface GameLevel {
	readonly terrain: TerrainGrid;
	readonly forest: readonly ForestTree[];
	readonly resourceSources: readonly ResourceSourceInstance[];
}

export function createDefaultResourceSources(): ResourceSourceInstance[] {
	return [
		{
			id: "river:main",
			kind: "river",
			position: { ...WATER_SOURCE_POSITION },
			yields: [{ resource: "bucket_of_water", extractionCost: 0 }],
		},
	];
}

export function createLevel(terrain: TerrainGrid, origin: Position): GameLevel {
	return {
		terrain,
		forest: generateForest(
			{ width: terrain.width, height: terrain.height },
			origin,
			undefined,
			terrain,
		),
		resourceSources: createDefaultResourceSources(),
	};
}
