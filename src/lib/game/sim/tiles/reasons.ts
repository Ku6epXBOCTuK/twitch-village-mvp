import type { TerrainGrid, TileReason } from "#lib/domain/tiles.js";
import { neighborMask } from "./autotile.js";

export const TILE_REASON_NOTES: Record<TileReason, string> = {
	plain: "Нет границы с другим типом: середина террейна.",
	edge: "Одна сторона с другим типом: ребро перехода.",
	outerCorner:
		"Две соседние стороны с внешним террейном и внутренняя диагональ: внешний угол.",
	innerCornerExternal:
		"Две соседние стороны с внутренним террейном и внешняя диагональ: внутренний угол.",
	innerCornerInternal:
		"Угол внешнего террейна, окружённого внутренним: внутренний угол на базовом тайле.",
	edgeOfEnclosedBase:
		"Одна сторона с внутренним террейном у базовой области внутри внутреннего: ребро на базовом тайле.",
	unrepresentable: "Комбинация границ не поддержана текущим набором тайлов.",
};

export function borderMask(grid: TerrainGrid, cell: number): number {
	const own = grid.cells[cell];
	const terrains = new Set(grid.cells);
	let mask = 0;
	for (const terrain of terrains) {
		if (terrain === own) continue;
		mask |= neighborMask(grid, cell, terrain);
	}
	return mask;
}
