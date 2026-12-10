import { describe, expect, it } from "vitest";
import type { TerrainGrid, TileReason } from "#lib/domain/tiles.js";
import { analyzeTerrain, autotile, mapTerrain } from "./autotile.js";
import { PRESETS } from "./presets.js";
import { TILE_REASON_NOTES } from "./reasons.js";

const T: Record<string, TerrainGrid["cells"][number]> = {
	".": "grass",
	s: "sand",
	w: "water",
};

function grid(rows: string[]): TerrainGrid {
	const width = rows[0].length;
	return {
		width,
		height: rows.length,
		cells: rows
			.join("")
			.split("")
			.map((cell) => T[cell] ?? "grass"),
	};
}

describe("autotile", () => {
	it("builds a sand blob from the upper 3x3 cells", () => {
		const result = autotile(
			grid([
				".......",
				".......",
				"..sss..",
				"..sss..",
				"..sss..",
				".......",
				".......",
			]),
		);
		const at = (x: number, y: number) => result[y * 7 + x];

		expect(at(3, 3).tile).toBe("sand:middle");
		expect(at(3, 2).tile).toBe("grass-sand:edgeN");
		expect(at(4, 3).tile).toBe("grass-sand:edgeE");
		expect(at(3, 4).tile).toBe("grass-sand:edgeS");
		expect(at(2, 3).tile).toBe("grass-sand:edgeW");
		expect(at(2, 2).tile).toBe("grass-sand:outerCornerNW");
		expect(at(4, 2).tile).toBe("grass-sand:outerCornerNE");
		expect(at(4, 4).tile).toBe("grass-sand:outerCornerSE");
		expect(at(2, 4).tile).toBe("grass-sand:outerCornerSW");
		expect(result.every((tile) => !tile.invalid)).toBe(true);
	});

	it("puts the external inner corner on a sand tip whose diagonal is grass", () => {
		const result = autotile(
			grid([".....", ".....", "..ss.", "..s..", "....."]),
		);
		expect(result[2 * 5 + 2].tile).toBe("grass-sand:innerCornerNW");
	});

	it("places the NW external inner corner on a diagonal grass joint", () => {
		const result = autotile(
			grid([".....", "..ss.", ".sss.", ".sss.", "....."]),
		);
		expect(result[12].tile).toBe("grass-sand:innerCornerNW");
	});

	it("places the NE external inner corner on a diagonal grass joint", () => {
		const result = autotile(
			grid([".....", ".ss..", ".sss.", ".sss.", "....."]),
		);
		expect(result[12].tile).toBe("grass-sand:innerCornerNE");
	});

	it("places the SW external inner corner on a diagonal grass joint", () => {
		const result = autotile(
			grid([".....", ".sss.", ".sss.", "..ss.", "....."]),
		);
		expect(result[12].tile).toBe("grass-sand:innerCornerSW");
	});

	it("places the SE external inner corner on a diagonal grass joint", () => {
		const result = autotile(
			grid([".....", ".sss.", ".sss.", ".ss..", "....."]),
		);
		expect(result[12].tile).toBe("grass-sand:innerCornerSE");
	});

	it("puts the four external inner corners on the diagonal joints of the sand blob", () => {
		const preset = PRESETS.find((item) => item.id === "gs-blob");
		if (!preset) throw new Error("preset not found; add a tile preset");
		const result = autotile(preset.grid);
		const at = (cell: number) => result[cell - 1].tile;

		expect(at(29)).toBe("grass-sand:innerCornerNW");
		expect(at(31)).toBe("grass-sand:innerCornerNE");
		expect(at(53)).toBe("grass-sand:innerCornerSW");
		expect(at(55)).toBe("grass-sand:innerCornerSE");
		expect(
			result.filter((tile) => tile.tile.includes("innerCorner")),
		).toHaveLength(4);
		expect(result.every((tile) => !tile.invalid)).toBe(true);
	});

	it("uses the inner corner for a concave sand corner in background grass", () => {
		const result = autotile(
			grid([".....", "..s..", ".ss..", "...ss", "....."]),
		);
		expect(result[2 * 5 + 2].tile).toBe("grass-sand:innerCornerSE");
	});

	it("builds a 2x2 grass island and keeps its sand neighbours plain", () => {
		const preset = PRESETS.find((item) => item.id === "gs-island");
		if (!preset) throw new Error("preset not found; add a tile preset");
		const result = autotile(preset.grid);
		const at = (x: number, y: number) => result[y * preset.grid.width + x];

		expect(at(5, 3).tile).toBe("grass-sand:innerCornerSE");
		expect(at(6, 3).tile).toBe("grass-sand:innerCornerSW");
		expect(at(5, 4).tile).toBe("grass-sand:innerCornerNE");
		expect(at(6, 4).tile).toBe("grass-sand:innerCornerNW");
		expect(at(5, 2).tile).toBe("sand:middle");
		expect(at(4, 3).tile).toBe("sand:middle");
		expect(
			result.filter((tile) => tile.tile.includes("innerCorner")),
		).toHaveLength(4);
		expect(result.every((tile) => !tile.invalid)).toBe(true);
	});

	it("puts island corners on a larger grass hole in a sand field", () => {
		const preset = PRESETS.find((item) => item.id === "gs-hole");
		if (!preset) throw new Error("preset not found; add a tile preset");
		const result = autotile(preset.grid);
		const at = (x: number, y: number) => result[y * preset.grid.width + x];

		expect(at(4, 2).tile).toBe("grass-sand:innerCornerSE");
		expect(at(6, 2).tile).toBe("grass-sand:innerCornerSW");
		expect(at(4, 4).tile).toBe("grass-sand:innerCornerNE");
		expect(at(6, 4).tile).toBe("grass-sand:innerCornerNW");
		expect(at(5, 3).tile).toBe("grass:middle");
		expect(at(4, 1).tile).toBe("sand:middle");
		expect(at(3, 2).tile).toBe("sand:middle");
		expect(
			result.filter((tile) => tile.tile.includes("innerCorner")),
		).toHaveLength(4);
		expect(result.every((tile) => !tile.invalid)).toBe(true);
	});

	it("flags shapes the atlas cannot represent", () => {
		const preset = PRESETS.find((item) => item.id === "gs-corridor");
		if (!preset) throw new Error("preset not found; add a tile preset");
		const result = autotile(preset.grid);
		const sandCells = result.filter(
			(_, index) => preset.grid.cells[index] === "sand",
		);

		expect(sandCells.length).toBe(8);
		expect(sandCells.every((tile) => tile.invalid)).toBe(true);
	});

	it("never leaves a bare middle to middle border", () => {
		const violations: string[] = [];
		let borders = 0;
		for (const preset of PRESETS) {
			const tiles = autotile(preset.grid);
			for (let y = 0; y < preset.grid.height; y++) {
				for (let x = 0; x < preset.grid.width; x++) {
					const current = y * preset.grid.width + x;
					if (tiles[current].invalid) continue;
					for (const [dx, dy] of [
						[1, 0],
						[0, 1],
					]) {
						const nx = x + dx;
						const ny = y + dy;
						if (nx >= preset.grid.width || ny >= preset.grid.height) continue;
						const next = ny * preset.grid.width + nx;
						if (tiles[next].invalid) continue;
						if (preset.grid.cells[current] === preset.grid.cells[next])
							continue;
						borders++;
						const a = tiles[current].tile.endsWith(":middle");
						const b = tiles[next].tile.endsWith(":middle");
						if (a && b) violations.push(`${preset.id} at ${x},${y}`);
					}
				}
			}
		}
		expect(borders).toBeGreaterThan(0);
		expect(violations).toEqual([]);
	});

	it("documents every decision the autotiler makes", () => {
		const documented = Object.keys(TILE_REASON_NOTES) as TileReason[];
		const seen = new Set<TileReason>();

		for (const preset of PRESETS) {
			for (const tile of autotile(preset.grid)) {
				expect(documented).toContain(tile.reason);
				expect(tile.invalid).toBe(tile.reason === "unrepresentable");
				seen.add(tile.reason);
			}
		}

		expect([...seen].sort()).toEqual([...documented].sort());
	});

	it("maps tiles from a single terrain analysis", () => {
		const preset = PRESETS.find((item) => item.id === "gs-island");
		if (!preset) throw new Error("preset not found; add a tile preset");
		const analysis = analyzeTerrain(preset.grid);

		expect(mapTerrain(preset.grid, analysis)).toEqual(autotile(preset.grid));
		expect(
			mapTerrain(preset.grid, {
				byBoundary: analysis.byBoundary.map((entry) => ({
					...entry,
					outerCorners: new Map(),
				})),
			}),
		).not.toEqual(autotile(preset.grid));
	});

	it("autotiles water-grass boundary with the same rules", () => {
		const result = autotile(
			grid([
				".......",
				".......",
				"..www..",
				"..www..",
				"..www..",
				".......",
				".......",
			]),
		);
		const at = (x: number, y: number) => result[y * 7 + x];
		expect(at(3, 3).tile).toBe("water:middle");
		expect(at(3, 2).tile).toBe("water-grass:edgeN");
		expect(at(2, 2).tile).toBe("water-grass:outerCornerNW");
		expect(result.every((tile) => !tile.invalid)).toBe(true);
	});

	it("autotiles water-sand boundary with beach tiles", () => {
		const result = autotile(
			grid([
				"sssssss",
				"sssssss",
				"sswwwss",
				"sswwwss",
				"sswwwss",
				"sssssss",
				"sssssss",
			]),
		);
		const at = (x: number, y: number) => result[y * 7 + x];
		expect(at(3, 3).tile).toBe("water:middle");
		expect(at(3, 2).tile).toBe("water-sand:edgeN");
		expect(at(2, 2).tile).toBe("water-sand:outerCornerNW");
		expect(at(4, 3).tile).toBe("water-sand:edgeE");
		expect(at(3, 4).tile).toBe("water-sand:edgeS");
		expect(result.every((tile) => !tile.invalid)).toBe(true);
	});
});
