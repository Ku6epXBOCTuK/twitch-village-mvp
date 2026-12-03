export {
	ALL_TILES,
	BOUNDARIES,
	BOUNDARY_BY_ID,
	type BoundaryDef,
	EDGE_ROLE,
	INNER_CORNER_ROLE,
	OUTER_CORNER_ROLE,
	TERRAIN_MIDDLES,
	TERRAIN_PRIORITY,
	TILE_DEFS,
	TILE_NUMBERS,
	atlasTilesForBoundary,
	boundaryFor,
	getTileDef,
	middleTile,
	tileFor,
	tileNumber,
	tilesForBoundary,
} from "./atlas.js";
export {
	analyzeTerrain,
	autotile,
	describeMask,
	mapTerrain,
	neighborMask,
	type BoundaryAnalysis,
	type TerrainAnalysis,
} from "./autotile.js";
export { createDefaultTerrain, createRng, generateMap } from "./generate.js";
export {
	MIXED_PRESETS,
	PRESETS,
	PRESETS_BY_BOUNDARY,
	type GridPreset,
} from "./presets.js";
export { TILE_REASON_NOTES, borderMask } from "./reasons.js";
export {
	type Corner,
	type Direction,
	type TerrainGrid,
	type TerrainId,
	type TileDef,
	type TileId,
	type TileReason,
	type TileResult,
	type TileRole,
	TILE_SIZE,
} from "./types.js";
