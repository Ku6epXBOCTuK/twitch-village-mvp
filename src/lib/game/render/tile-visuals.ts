import { BOUNDARY_VISUALS, type BoundaryVisual } from "#lib/assets/atlas.js";
import { ASSETS, type AssetPath } from "#lib/assets/manifest.js";
import {
	type BoundaryId,
	middleTileId,
	type TerrainId,
	TILE_SIZE,
	type TileId,
	type TileRole,
	tileId,
} from "#lib/domain/tiles.js";
import { invariant } from "#lib/invariant.js";

export interface TileVisual {
	readonly image: AssetPath;
	readonly col: number;
	readonly row: number;
	readonly sheetWidth: number;
	readonly sheetHeight: number;
}

export type { BoundaryVisual };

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
