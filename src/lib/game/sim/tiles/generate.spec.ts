import { describe, expect, it } from "vitest";
import { MAP_HEIGHT_CELLS, MAP_WIDTH_CELLS } from "../config.js";
import { autotile } from "./autotile.js";
import { createDefaultTerrain, createRng, generateMap } from "./generate.js";

describe("generateMap", () => {
	it("repeats the same cells for the same seed", () => {
		const first = generateMap(48, 32, createRng(42));
		const second = generateMap(48, 32, createRng(42));
		expect(first).toEqual(second);
	});

	it("creates the configured map through the default factory", () => {
		const grid = createDefaultTerrain();
		expect(grid.width).toBe(MAP_WIDTH_CELLS);
		expect(grid.height).toBe(MAP_HEIGHT_CELLS);
		expect(grid.cells).toHaveLength(MAP_WIDTH_CELLS * MAP_HEIGHT_CELLS);
		expect(autotile(grid).every((tile) => !tile.invalid)).toBe(true);
	});

	it("generates maps the atlas can draw", () => {
		for (let seed = 1; seed <= 12; seed++) {
			const grid = generateMap(48, 32, createRng(seed));
			const tiles = autotile(grid);
			expect(
				tiles.every((tile) => !tile.invalid),
				`seed ${seed}`,
			).toBe(true);
			expect(
				grid.cells.filter((cell) => cell === "path").length,
			).toBeGreaterThan(0);
			expect(
				tiles.filter(
					(tile, index) =>
						tile.tile.startsWith("grassCorner") &&
						grid.cells[index] === "grass",
				).length,
			).toBeGreaterThan(0);
		}
	});
});
