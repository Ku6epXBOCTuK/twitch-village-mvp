import {
	type BoundaryId,
	type Corner,
	type Direction,
	middleTileId,
	type TerrainId,
	type TileDef,
	type TileId,
	type TileRole,
	tileId,
} from "#lib/domain/tiles.js";
import { invariant } from "#lib/invariant.js";

export interface BoundaryDef {
	readonly id: BoundaryId;
	readonly inner: TerrainId;
	readonly outer: TerrainId;
	readonly label: string;
	readonly roles: readonly TileRole[];
}

const STANDARD_ROLES: readonly TileRole[] = [
	"outerCornerNW",
	"edgeN",
	"outerCornerNE",
	"edgeW",
	"edgeE",
	"outerCornerSW",
	"edgeS",
	"outerCornerSE",
	"innerCornerSE",
	"innerCornerSW",
	"innerCornerNE",
	"innerCornerNW",
];

const DECOR_ROLES: readonly TileRole[] = ["decor0", "decor1", "decor2"];

const SAND_ROLES: readonly TileRole[] = [...STANDARD_ROLES, ...DECOR_ROLES];
const WATER_ROLES: readonly TileRole[] = [...STANDARD_ROLES, ...DECOR_ROLES];
const BEACH_ROLES: readonly TileRole[] = [
	"innerCornerSE",
	"edgeS",
	"innerCornerSW",
	"edgeE",
	"edgeW",
	"innerCornerNE",
	"edgeN",
	"innerCornerNW",
	"outerCornerNW",
	"outerCornerNE",
	"outerCornerSW",
	"outerCornerSE",
];

export const BOUNDARIES: readonly BoundaryDef[] = [
	{
		id: "grass-sand",
		inner: "sand",
		outer: "grass",
		label: "Трава / Песок",
		roles: SAND_ROLES,
	},
	{
		id: "water-grass",
		inner: "water",
		outer: "grass",
		label: "Вода / Трава",
		roles: WATER_ROLES,
	},
	{
		id: "water-sand",
		inner: "water",
		outer: "sand",
		label: "Вода / Песок",
		roles: BEACH_ROLES,
	},
];

export const BOUNDARY_BY_ID = new Map<string, BoundaryDef>(
	BOUNDARIES.map((boundary) => [boundary.id, boundary]),
);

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

export const TERRAIN_MIDDLES: Record<TerrainId, { label: string }> = {
	grass: { label: "Трава, середина" },
	sand: { label: "Песок, середина" },
	water: { label: "Вода, середина" },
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

export function buildTileDefs(): Map<TileId, TileDef> {
	const defs = new Map<TileId, TileDef>();

	for (const [terrain, info] of Object.entries(TERRAIN_MIDDLES) as [
		TerrainId,
		{ label: string },
	][]) {
		const id = middleTileId(terrain);
		defs.set(id, { id, label: info.label, role: "middle" });
	}

	for (const boundary of BOUNDARIES) {
		for (const role of boundary.roles) {
			const id = tileId(boundary.id, role);
			defs.set(id, {
				id,
				label: `${boundary.label}: ${ROLE_LABELS[role]}`,
				role,
				boundary: boundary.id,
			});
		}
	}

	return defs;
}

export const TILE_DEFS = buildTileDefs();

export function getTileDef(id: TileId): TileDef {
	const def = TILE_DEFS.get(id);
	invariant(def, `Unknown tile: ${id}`);
	return def;
}

export function tileFor(boundary: BoundaryId, role: TileRole): TileId {
	return tileId(boundary, role);
}

export function middleTile(terrain: TerrainId): TileId {
	return middleTileId(terrain);
}

export const ALL_TILES: readonly TileDef[] = [...TILE_DEFS.values()];

export const TILE_NUMBERS = new Map<TileId, number>(
	ALL_TILES.map((tile, index) => [tile.id, index + 1]),
);

export function tileNumber(id: TileId): number {
	return TILE_NUMBERS.get(id) ?? 0;
}

export function tilesForBoundary(boundary: BoundaryId): TileDef[] {
	return ALL_TILES.filter((tile) => tile.boundary === boundary);
}

export function atlasTilesForBoundary(boundary: BoundaryId): TileDef[] {
	return tilesForBoundary(boundary).filter(
		(tile) => !tile.role.startsWith("decor"),
	);
}
