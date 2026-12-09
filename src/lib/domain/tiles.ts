export const TILE_SIZE = 16;

export type TerrainId = "grass" | "sand" | "water";

export const TERRAIN_IDS = ["grass", "sand", "water"] as const;

export const BOUNDARY_IDS = [
	"grass-sand",
	"water-grass",
	"water-sand",
] as const;
export type BoundaryId = (typeof BOUNDARY_IDS)[number];

export type Direction = "n" | "e" | "s" | "w";

export type Corner = "nw" | "ne" | "se" | "sw";

export type TileRole =
	| "middle"
	| "edgeN"
	| "edgeE"
	| "edgeS"
	| "edgeW"
	| "outerCornerNW"
	| "outerCornerNE"
	| "outerCornerSE"
	| "outerCornerSW"
	| "innerCornerNW"
	| "innerCornerNE"
	| "innerCornerSE"
	| "innerCornerSW"
	| "decor0"
	| "decor1"
	| "decor2";

declare const tileIdBrand: unique symbol;

export type TileId = string & { readonly [tileIdBrand]: true };

export function tileId(boundary: BoundaryId, role: TileRole): TileId {
	return `${boundary}:${role}` as TileId;
}

export function middleTileId(terrain: TerrainId): TileId {
	return `${terrain}:middle` as TileId;
}

export interface TileDef {
	readonly id: TileId;
	readonly label: string;
	readonly role: TileRole;
	readonly boundary?: BoundaryId;
}

export interface TerrainGrid {
	width: number;
	height: number;
	cells: TerrainId[];
}

export type TileReason =
	| "plain"
	| "edge"
	| "outerCorner"
	| "innerCornerExternal"
	| "innerCornerInternal"
	| "edgeOfEnclosedBase"
	| "unrepresentable";

export interface TileResult {
	tile: TileId;
	invalid: boolean;
	reason: TileReason;
}
