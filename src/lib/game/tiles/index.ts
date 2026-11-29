export type { TileAssetPath } from "./atlas.js";
export {
	ALL_TILES,
	ATLAS_CELLS,
	GRASS_MIDDLE,
	PATH_ATLAS,
	PATH_MIDDLE,
	SOURCE_SIZE,
	sourceUrl,
	TILE_ASSETS,
	TILE_DEFS,
	TILE_NUMBERS,
	tileNumber,
} from "./atlas.js";
export {
	analyzeTerrain,
	autotile,
	describeMask,
	findGrassCorners,
	mapTerrain,
	neighborMask,
	type TerrainAnalysis,
} from "./autotile.js";
export { createDefaultTerrain, createRng, generateMap } from "./generate.js";
export { type GridPreset, PRESETS } from "./presets.js";
export { borderMask, TILE_REASON_NOTES } from "./reasons.js";
export {
	type Corner,
	type Direction,
	type TerrainGrid,
	type TerrainId,
	TILE_SIZE,
	type TileDef,
	type TileId,
	type TileReason,
	type TileResult,
	type TileSource,
} from "./types.js";
