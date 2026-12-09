import { ASSETS, type AssetPath } from "#lib/assets/manifest.js";
import { invariant } from "#lib/invariant.js";
import {
	type BoundaryId,
	middleTileId,
	type TerrainId,
	TILE_SIZE,
	type TileId,
	type TileRole,
	tileId,
} from "../sim/tiles/types.js";

export interface TileVisual {
	readonly image: AssetPath;
	readonly col: number;
	readonly row: number;
	readonly sheetWidth: number;
	readonly sheetHeight: number;
}

interface RoleVisual {
	col: number;
	row: number;
	image?: AssetPath;
	width?: number;
	height?: number;
}

export interface BoundaryVisual {
	readonly image: AssetPath;
	readonly width: number;
	readonly height: number;
	readonly roles: Partial<Record<TileRole, RoleVisual>>;
}

const STANDARD_ROLES: Partial<Record<TileRole, RoleVisual>> = {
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
};

function decorRoles(image: AssetPath): Partial<Record<TileRole, RoleVisual>> {
	return {
		decor0: { col: 0, row: 0, image, width: 48, height: 16 },
		decor1: { col: 1, row: 0, image, width: 48, height: 16 },
		decor2: { col: 2, row: 0, image, width: 48, height: 16 },
	};
}

const SAND_ROLES: Partial<Record<TileRole, RoleVisual>> = {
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
	...decorRoles(ASSETS.tiles.sandDecor),
};

const WATER_ROLES: Partial<Record<TileRole, RoleVisual>> = {
	...STANDARD_ROLES,
	...decorRoles(ASSETS.tiles.waterDecor),
};

const BEACH_ROLES: Partial<Record<TileRole, RoleVisual>> = {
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

export const BOUNDARY_VISUALS: Record<BoundaryId, BoundaryVisual> = {
	"grass-sand": {
		image: ASSETS.tiles.sandAtlas,
		width: 256,
		height: 160,
		roles: SAND_ROLES,
	},
	"water-grass": {
		image: ASSETS.tiles.waterAtlas,
		width: 48,
		height: 80,
		roles: WATER_ROLES,
	},
	"water-sand": {
		image: ASSETS.tiles.beachAtlas,
		width: 480,
		height: 48,
		roles: BEACH_ROLES,
	},
};

const TERRAIN_MIDDLE_IMAGES: Record<TerrainId, AssetPath> = {
	grass: ASSETS.tiles.grassMiddle,
	sand: ASSETS.tiles.sandMiddle,
	water: ASSETS.tiles.waterMiddle,
};

function buildTileVisuals(): Map<TileId, TileVisual> {
	const visuals = new Map<TileId, TileVisual>();

	for (const terrain of Object.keys(TERRAIN_MIDDLE_IMAGES) as TerrainId[]) {
		visuals.set(middleTileId(terrain), {
			image: TERRAIN_MIDDLE_IMAGES[terrain],
			col: 0,
			row: 0,
			sheetWidth: TILE_SIZE,
			sheetHeight: TILE_SIZE,
		});
	}

	for (const [boundaryId, boundary] of Object.entries(BOUNDARY_VISUALS) as [
		BoundaryId,
		BoundaryVisual,
	][]) {
		for (const [role, pos] of Object.entries(boundary.roles) as [
			TileRole,
			RoleVisual,
		][]) {
			visuals.set(tileId(boundaryId, role), {
				image: pos.image ?? boundary.image,
				col: pos.col,
				row: pos.row,
				sheetWidth: pos.width ?? boundary.width,
				sheetHeight: pos.height ?? boundary.height,
			});
		}
	}

	return visuals;
}

export const TILE_VISUALS = buildTileVisuals();

export function getTileVisual(id: TileId): TileVisual {
	const visual = TILE_VISUALS.get(id);
	invariant(visual, `Unknown tile: ${id}`);
	return visual;
}

export function getBoundaryVisual(id: BoundaryId): BoundaryVisual {
	const visual = BOUNDARY_VISUALS[id];
	invariant(visual, `Unknown boundary: ${id}`);
	return visual;
}
