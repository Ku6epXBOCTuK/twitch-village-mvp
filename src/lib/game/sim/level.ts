import {
	CAMPFIRE_POSITION,
	WATER_SOURCE_POSITION,
	WELL_POSITION,
	WORK_CAMPFIRE_DURATION,
} from "./config.js";
import type { TerrainGrid } from "./tiles/types.js";
import type {
	Position,
	ResourceSourceInstance,
	RestSourceInstance,
	WorkPointGroups,
} from "./types.js";
import {
	generateWorkSurfaces,
	type WorkSurfaceInstance,
} from "./work-surfaces.js";

export interface GameLevel {
	readonly terrain: TerrainGrid;
	readonly surfaces: readonly WorkSurfaceInstance[];
	readonly resourceSources: readonly ResourceSourceInstance[];
	readonly restSources: readonly RestSourceInstance[];
	readonly workPoints: WorkPointGroups;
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
	const { surfaces, workPoints } = generateWorkSurfaces(terrain, origin);
	return {
		terrain,
		surfaces,
		resourceSources: createDefaultResourceSources(),
		restSources: createDefaultRestSources(),
		workPoints,
	};
}
