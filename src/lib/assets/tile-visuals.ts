import { DEFAULT_SEASON, type Season, SEASONS } from "#lib/domain/season.ts";
import {
	BOUNDARY_IDS,
	middleTileId,
	type TerrainId,
	TERRAIN_IDS,
	TILE_SIZE,
	type TileId,
	type TileRole,
	tileId,
} from "#lib/domain/tiles.ts";
import { invariant } from "#lib/invariant.ts";
import { getBoundaryVisual, type BoundaryVisual } from "./atlas.ts";
import { ASSETS, type AssetPath } from "./manifest.ts";

export interface TileVisual {
	readonly image: AssetPath;
	readonly col: number;
	readonly row: number;
	readonly sheetWidth: number;
	readonly sheetHeight: number;
}

export type { BoundaryVisual };
export { getBoundaryVisual };

const TERRAIN_MIDDLE_IMAGES: Record<TerrainId, AssetPath> = {
	grass: ASSETS.tiles.grassMiddle,
	sand: ASSETS.tiles.sandMiddle,
	water: ASSETS.tiles.waterMiddle,
};

const MIDDLE_OVERRIDES: Record<
	Season,
	Partial<Record<TerrainId, TileVisual>>
> = {
	summer: {},
	winter: {
		grass: {
			image: ASSETS.tiles.winterGrass,
			col: 5,
			row: 4,
			sheetWidth: 128,
			sheetHeight: 80,
		},
	},
};

function buildTileVisuals(season: Season): Map<TileId, TileVisual> {
	const visuals = new Map<TileId, TileVisual>();

	for (const terrain of TERRAIN_IDS) {
		visuals.set(
			middleTileId(terrain),
			MIDDLE_OVERRIDES[season]?.[terrain] ?? {
				image: TERRAIN_MIDDLE_IMAGES[terrain],
				col: 0,
				row: 0,
				sheetWidth: TILE_SIZE,
				sheetHeight: TILE_SIZE,
			},
		);
	}

	for (const boundaryId of BOUNDARY_IDS) {
		const boundary = getBoundaryVisual(boundaryId, season);
		for (const [role, pos] of Object.entries(boundary.roles) as [
			TileRole,
			{
				col: number;
				row: number;
				image?: AssetPath;
				width?: number;
				height?: number;
			},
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

export const TILE_VISUALS: Record<Season, Map<TileId, TileVisual>> = {
	summer: buildTileVisuals("summer"),
	winter: buildTileVisuals("winter"),
};

export function getTileVisual(
	id: TileId,
	season: Season = DEFAULT_SEASON,
): TileVisual {
	const visual = TILE_VISUALS[season].get(id);
	invariant(visual, `Unknown tile: ${id}`);
	return visual;
}

export function allTileVisuals(): readonly TileVisual[] {
	const unique = new Map<string, TileVisual>();
	for (const season of SEASONS) {
		for (const visual of TILE_VISUALS[season].values()) {
			const key = `${visual.image}:${visual.col}:${visual.row}:${visual.sheetWidth}x${visual.sheetHeight}`;
			unique.set(key, visual);
		}
	}
	return [...unique.values()];
}
