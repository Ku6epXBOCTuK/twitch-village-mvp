import { type TerrainGrid, TILE_SIZE } from "#lib/domain/tiles.js";
import type { Position, Size } from "../types.js";

export interface PlacementArea {
	readonly origin: Position;
	readonly columns: number;
	readonly rows: number;
	readonly step: number;
	readonly jitter?: number;
	readonly skipChance?: number;
	readonly edgeSkipChance?: number;
}

export function scatter(
	area: PlacementArea,
	origin: Position,
	rng: () => number,
	bounds?: Size,
	terrain?: TerrainGrid,
): Position[] {
	const positions: Position[] = [];
	for (let row = 0; row < area.rows; row++) {
		for (let col = 0; col < area.columns; col++) {
			const edge = row >= area.rows - 2 || col >= area.columns - 2;
			const skip =
				(edge ? area.edgeSkipChance : undefined) ?? area.skipChance ?? 0;
			if (rng() < skip) continue;

			const x =
				origin.x +
				area.origin.x +
				col * area.step +
				(rng() - 0.5) * 2 * (area.jitter ?? 0);
			const y =
				origin.y +
				area.origin.y +
				row * area.step +
				(rng() - 0.5) * 2 * (area.jitter ?? 0);
			const cellX = Math.floor(x / TILE_SIZE);
			const cellY = Math.floor(y / TILE_SIZE);
			if (bounds) {
				if (
					cellX < 0 ||
					cellX >= bounds.width ||
					cellY < 0 ||
					cellY >= bounds.height
				) {
					continue;
				}
			}
			if (terrain && terrain.cells[cellY * terrain.width + cellX] === "water") {
				continue;
			}
			positions.push({ x, y });
		}
	}
	return positions;
}

export function grid(area: PlacementArea, origin: Position): Position[] {
	const positions: Position[] = [];
	for (let row = 0; row < area.rows; row++) {
		for (let col = 0; col < area.columns; col++) {
			positions.push({
				x: origin.x + area.origin.x + col * area.step,
				y: origin.y + area.origin.y + row * area.step,
			});
		}
	}
	return positions;
}
