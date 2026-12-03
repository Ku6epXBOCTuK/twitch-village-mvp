import { type ForestTree, generateForest } from "./tiles/forest.js";
import type { TerrainGrid } from "./tiles/types.js";
import type { Position } from "./types.js";

export interface GameLevel {
	readonly terrain: TerrainGrid;
	readonly forest: readonly ForestTree[];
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
	};
}
