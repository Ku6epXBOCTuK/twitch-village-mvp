import {
	CAMPFIRE_POSITION,
	WATER_SOURCE_POSITION,
	WELL_POSITION,
	WORK_CAMPFIRE_DURATION,
} from "./config.js";
import { type ForestTree, generateForest } from "./tiles/forest.js";
import type { TerrainGrid } from "./tiles/types.js";
import type {
	Position,
	ResourceSourceInstance,
	RestSourceInstance,
} from "./types.js";

export interface GameLevel {
	readonly terrain: TerrainGrid;
	readonly forest: readonly ForestTree[];
	readonly resourceSources: readonly ResourceSourceInstance[];
	readonly restSources: readonly RestSourceInstance[];
}

export function createDefaultResourceSources(): ResourceSourceInstance[] {
	return [
		{
			id: "well:main",
			kind: "well",
			position: { ...WELL_POSITION },
			yields: [{ resource: "bucket_of_water", extractionCost: 0 }],
		},
		{
			id: "river:main",
			kind: "river",
			position: { ...WATER_SOURCE_POSITION },
			yields: [{ resource: "bucket_of_water", extractionCost: 0 }],
		},
	];
}

export function createDefaultRestSources(): RestSourceInstance[] {
	return [
		{
			id: "campfire:main",
			kind: "campfire",
			position: { ...CAMPFIRE_POSITION },
			duration: WORK_CAMPFIRE_DURATION,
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
		restSources: createDefaultRestSources(),
	};
}
