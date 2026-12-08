import { ASSETS, type AssetPath } from "#lib/assets/manifest.js";
import { invariant } from "#lib/invariant.js";
import type {
	Corner,
	Direction,
	TerrainId,
	TileDef,
	TileRole,
} from "./types.js";
import { TILE_SIZE } from "./types.js";

type RoleDef = {
	col: number;
	row: number;
	image?: AssetPath;
	width?: number;
	height?: number;
};

export interface BoundaryDef {
	id: string;
	inner: TerrainId;
	outer: TerrainId;
	label: string;
	atlas: string;
	atlasWidth: number;
	atlasHeight: number;
	middle: string;
	roles: Partial<Record<TileRole, RoleDef>>;
}

const STANDARD_ROLES: Partial<Record<TileRole, { col: number; row: number }>> =
	{
		outerCornerNW: { col: 0, row: 0 },
		edgeN: { col: 1, row: 0 },
		outerCornerNE: { col: 2, row: 0 },
		edgeW: { col: 0, row: 1 },
		edgeE: { col: 2, row: 1 },
		outerCornerSW: { col: 0, row: 2 },
		edgeS: { col: 1, row: 2 },
		outerCornerSE: { col: 2, row: 2 },
		innerCornerSE: { col: 0, row: 3 },
		innerCornerSW: { col: 1, row: 3 },
		innerCornerNE: { col: 0, row: 4 },
		innerCornerNW: { col: 1, row: 4 },
		decor0: { col: 0, row: 5 },
		decor1: { col: 1, row: 5 },
		decor2: { col: 2, row: 5 },
	};

const SAND_ROLES: Partial<Record<TileRole, RoleDef>> = {
	outerCornerNW: { col: 0, row: 5 },
	edgeN: { col: 1, row: 5 },
	outerCornerNE: { col: 2, row: 5 },
	edgeW: { col: 0, row: 6 },
	edgeE: { col: 2, row: 6 },
	outerCornerSW: { col: 0, row: 7 },
	edgeS: { col: 1, row: 7 },
	outerCornerSE: { col: 2, row: 7 },
	innerCornerSE: { col: 0, row: 8 },
	innerCornerSW: { col: 1, row: 8 },
	innerCornerNE: { col: 0, row: 9 },
	innerCornerNW: { col: 1, row: 9 },
	decor0: {
		col: 0,
		row: 0,
		image: ASSETS.tiles.sandDecor,
		width: 48,
		height: 16,
	},
	decor1: {
		col: 1,
		row: 0,
		image: ASSETS.tiles.sandDecor,
		width: 48,
		height: 16,
	},
	decor2: {
		col: 2,
		row: 0,
		image: ASSETS.tiles.sandDecor,
		width: 48,
		height: 16,
	},
};

const WATER_ROLES: Partial<Record<TileRole, RoleDef>> = {
	...STANDARD_ROLES,
	decor0: {
		col: 0,
		row: 0,
		image: ASSETS.tiles.waterDecor,
		width: 48,
		height: 16,
	},
	decor1: {
		col: 1,
		row: 0,
		image: ASSETS.tiles.waterDecor,
		width: 48,
		height: 16,
	},
	decor2: {
		col: 2,
		row: 0,
		image: ASSETS.tiles.waterDecor,
		width: 48,
		height: 16,
	},
};

const BEACH_ROLES: Partial<Record<TileRole, RoleDef>> = {
	innerCornerSE: { col: 0, row: 0 },
	edgeS: { col: 1, row: 0 },
	innerCornerSW: { col: 2, row: 0 },
	edgeE: { col: 0, row: 1 },
	edgeW: { col: 2, row: 1 },
	innerCornerNE: { col: 0, row: 2 },
	edgeN: { col: 1, row: 2 },
	innerCornerNW: { col: 2, row: 2 },
	outerCornerNW: { col: 3, row: 0 },
	outerCornerNE: { col: 4, row: 0 },
	outerCornerSW: { col: 3, row: 1 },
	outerCornerSE: { col: 4, row: 1 },
};

export const BOUNDARIES: readonly BoundaryDef[] = [
	{
		id: "grass-sand",
		inner: "sand",
		outer: "grass",
		label: "Трава / Песок",
		atlas: ASSETS.tiles.sandAtlas,
		atlasWidth: 256,
		atlasHeight: 160,
		middle: ASSETS.tiles.sandMiddle,
		roles: SAND_ROLES,
	},
	{
		id: "water-grass",
		inner: "water",
		outer: "grass",
		label: "Вода / Трава",
		atlas: ASSETS.tiles.waterAtlas,
		atlasWidth: 48,
		atlasHeight: 80,
		middle: ASSETS.tiles.waterMiddle,
		roles: WATER_ROLES,
	},
	{
		id: "water-sand",
		inner: "water",
		outer: "sand",
		label: "Вода / Песок",
		atlas: ASSETS.tiles.beachAtlas,
		atlasWidth: 480,
		atlasHeight: 48,
		middle: ASSETS.tiles.waterMiddle,
		roles: BEACH_ROLES,
	},
];

export const BOUNDARY_BY_ID = new Map(BOUNDARIES.map((b) => [b.id, b]));

export const BOUNDARY_BY_PAIR = new Map<string, BoundaryDef>();
for (const boundary of BOUNDARIES) {
	BOUNDARY_BY_PAIR.set(pairKey(boundary.inner, boundary.outer), boundary);
	BOUNDARY_BY_PAIR.set(pairKey(boundary.outer, boundary.inner), boundary);
}

function pairKey(a: TerrainId, b: TerrainId): string {
	return `${a}|${b}`;
}

export function boundaryFor(
	a: TerrainId,
	b: TerrainId,
): BoundaryDef | undefined {
	return BOUNDARY_BY_PAIR.get(pairKey(a, b));
}

export const TERRAIN_MIDDLES: Record<
	TerrainId,
	{ image: string; label: string }
> = {
	grass: { image: ASSETS.tiles.grassMiddle, label: "Трава, середина" },
	sand: { image: ASSETS.tiles.sandMiddle, label: "Песок, середина" },
	water: { image: ASSETS.tiles.waterMiddle, label: "Вода, середина" },
};

export const TERRAIN_PRIORITY: Record<TerrainId, number> = {
	grass: 0,
	sand: 1,
	water: 2,
};

const ROLE_LABELS: Record<TileRole, string> = {
	middle: "Середина",
	edgeN: "Ребро, север",
	edgeE: "Ребро, восток",
	edgeS: "Ребро, юг",
	edgeW: "Ребро, запад",
	outerCornerNW: "Внешний угол, СЗ",
	outerCornerNE: "Внешний угол, СВ",
	outerCornerSE: "Внешний угол, ЮВ",
	outerCornerSW: "Внешний угол, ЮЗ",
	innerCornerNW: "Внутренний угол, СЗ",
	innerCornerNE: "Внутренний угол, СВ",
	innerCornerSE: "Внутренний угол, ЮВ",
	innerCornerSW: "Внутренний угол, ЮЗ",
	decor0: "Декор 1",
	decor1: "Декор 2",
	decor2: "Декор 3",
};

export const EDGE_ROLE: Record<Direction, TileRole> = {
	n: "edgeN",
	e: "edgeE",
	s: "edgeS",
	w: "edgeW",
};

export const OUTER_CORNER_ROLE: Record<Corner, TileRole> = {
	nw: "outerCornerNW",
	ne: "outerCornerNE",
	se: "outerCornerSE",
	sw: "outerCornerSW",
};

export const INNER_CORNER_ROLE: Record<Corner, TileRole> = {
	nw: "innerCornerNW",
	ne: "innerCornerNE",
	se: "innerCornerSE",
	sw: "innerCornerSW",
};

function tileId(boundary: string, role: TileRole): string {
	return `${boundary}:${role}`;
}

function middleTileId(terrain: TerrainId): string {
	return `${terrain}:middle`;
}

export function buildTileDefs(): Map<string, TileDef> {
	const defs = new Map<string, TileDef>();

	for (const [terrain, info] of Object.entries(TERRAIN_MIDDLES) as [
		TerrainId,
		{ image: string; label: string },
	][]) {
		const id = middleTileId(terrain);
		defs.set(id, {
			id,
			image: info.image,
			col: 0,
			row: 0,
			sheetWidth: TILE_SIZE,
			sheetHeight: TILE_SIZE,
			label: info.label,
		});
	}

	for (const boundary of BOUNDARIES) {
		for (const [role, pos] of Object.entries(boundary.roles) as [
			TileRole,
			RoleDef,
		][]) {
			const id = tileId(boundary.id, role);
			defs.set(id, {
				id,
				image: pos.image ?? boundary.atlas,
				col: pos.col,
				row: pos.row,
				sheetWidth: pos.width ?? boundary.atlasWidth,
				sheetHeight: pos.height ?? boundary.atlasHeight,
				label: `${boundary.label}: ${ROLE_LABELS[role]}`,
			});
		}
	}

	return defs;
}

export const TILE_DEFS = buildTileDefs();

export function getTileDef(id: string): TileDef {
	const def = TILE_DEFS.get(id);
	invariant(def, `Unknown tile: ${id}`);
	return def;
}

export function tileFor(boundaryId: string, role: TileRole): string {
	return tileId(boundaryId, role);
}

export function middleTile(terrain: TerrainId): string {
	return middleTileId(terrain);
}

export const ALL_TILES: readonly TileDef[] = [...TILE_DEFS.values()];

export const TILE_NUMBERS = new Map<string, number>(
	ALL_TILES.map((tile, index) => [tile.id, index + 1]),
);

export function tileNumber(id: string): number {
	return TILE_NUMBERS.get(id) ?? 0;
}

export function tilesForBoundary(boundaryId: string): TileDef[] {
	return ALL_TILES.filter(
		(tile) =>
			tile.id.startsWith(`${boundaryId}:`) && !tile.id.includes(":decor"),
	);
}

export function atlasTilesForBoundary(boundaryId: string): TileDef[] {
	return ALL_TILES.filter(
		(tile) =>
			tile.id.startsWith(`${boundaryId}:`) &&
			tile.sheetWidth > TILE_SIZE &&
			!tile.id.includes(":decor"),
	);
}
