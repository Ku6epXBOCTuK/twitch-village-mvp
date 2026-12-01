import { neighborMask } from "./autotile.js";
import type { TerrainGrid, TileReason } from "./types.js";

export const TILE_REASON_NOTES: Record<TileReason, string> = {
	plain: "Нет границы с противоположным типом: середина дорожки или травы.",
	edge: "Одна сторона с травой: переход внутри дорожного тайла.",
	pathCorner: "Диагональ дорожки: верхний угол внутри дорожного тайла.",
	grassCornerExternal: "Диагональ травы: внешний угол из нижнего пятна.",
	grassCornerInternal:
		"Угол травы, окружённой дорожкой: тайл из нижнего пятна.",
	edgeOfEnclosedGrass:
		"Одна сторона дорожки у травы внутри дорожки: переход в травяном тайле.",
	unrepresentable:
		"Противоположные стороны, три стороны или одиночная клетка: тайла нет.",
};

export function borderMask(grid: TerrainGrid, cell: number): number {
	return neighborMask(
		grid,
		cell,
		grid.cells[cell] === "path" ? "grass" : "path",
	);
}
