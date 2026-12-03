export const TILE_SIZE = 16;

export type TerrainId = "grass" | "sand" | "water";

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

export type TileId = string;

export interface TileDef {
	id: TileId;
	image: string;
	col: number;
	row: number;
	sheetWidth: number;
	sheetHeight: number;
	label: string;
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
	tile: string;
	invalid: boolean;
	reason: TileReason;
}
