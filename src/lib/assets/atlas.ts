import { DEFAULT_SEASON, type Season } from "#lib/domain/season.ts";
import type { BoundaryId, TileRole } from "#lib/domain/tiles.ts";
import { ASSETS, type AssetPath } from "./manifest.ts";

export interface RoleVisual {
	readonly col: number;
	readonly row: number;
	readonly image?: AssetPath;
	readonly width?: number;
	readonly height?: number;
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

export const BOUNDARY_VISUALS = {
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
} as const satisfies Record<BoundaryId, BoundaryVisual>;

export const SEASON_BOUNDARY_OVERRIDES: Record<
	Season,
	Partial<Record<BoundaryId, BoundaryVisual>>
> = {
	summer: {},
	winter: {
		"water-grass": {
			image: ASSETS.tiles.winterGrass,
			width: 128,
			height: 80,
			roles: WATER_ROLES,
		},
	},
};

export function getBoundaryVisual(
	id: BoundaryId,
	season: Season = DEFAULT_SEASON,
): BoundaryVisual {
	return SEASON_BOUNDARY_OVERRIDES[season]?.[id] ?? BOUNDARY_VISUALS[id];
}
