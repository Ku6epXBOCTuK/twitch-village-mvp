import { describe, expect, it } from "vitest";
import { createRng } from "./tiles/generate.js";
import { createDefaultTerrain, type TerrainGrid } from "./tiles/index.js";
import { grid, type PlacementArea, scatter } from "./tiles/placement.js";
import type { WorkPointKind } from "./types.js";
import { generateWorkSurfaces } from "./work-surfaces.js";

const scatterArea: PlacementArea = {
	origin: { x: 16, y: 16 },
	columns: 3,
	rows: 2,
	step: 60,
	jitter: 20,
};

const gridArea: PlacementArea = {
	origin: { x: 16, y: 16 },
	columns: 3,
	rows: 2,
	step: 60,
};

describe("work surface placement", () => {
	it("scatters positions repeatably with random offsets", () => {
		const jitter = scatterArea.jitter ?? 0;
		const first = scatter(scatterArea, { x: 0, y: 0 }, createRng(7));
		const second = scatter(scatterArea, { x: 0, y: 0 }, createRng(7));

		expect(first).toEqual(second);
		expect(
			new Set(first.map((point) => Math.round(point.x))).size,
		).toBeGreaterThan(1);
		expect(
			first.every(
				(point) =>
					point.x >= scatterArea.origin.x - jitter &&
					point.x <=
						scatterArea.origin.x +
							(scatterArea.columns - 1) * scatterArea.step +
							jitter,
			),
		).toBe(true);
	});

	it("places surfaces in even rows and columns when the layout is a grid", () => {
		const points = grid(gridArea, { x: 0, y: 0 });

		expect(points[1]!.x - points[0]!.x).toBe(gridArea.step);
		expect(points[3]!.y - points[0]!.y).toBe(gridArea.step);
		expect(points[gridArea.columns]!.y - points[0]!.y).toBe(gridArea.step);
	});

	it("does not scatter onto water", () => {
		const terrain: TerrainGrid = {
			width: 4,
			height: 4,
			cells: Array.from({ length: 16 }, () => "water"),
		};
		const area = { ...gridArea, step: 16 };
		const bounds = { width: 4, height: 4 };

		expect(
			scatter(area, { x: 0, y: 0 }, createRng(7), bounds, terrain),
		).toHaveLength(0);
		expect(
			scatter(area, { x: 0, y: 0 }, createRng(7), bounds, {
				...terrain,
				cells: Array.from({ length: 16 }, () => "grass"),
			}),
		).toHaveLength(area.columns * area.rows);
	});

	it("derives every work point group from the generated surfaces", () => {
		const { surfaces, workPoints } = generateWorkSurfaces(
			createDefaultTerrain(),
			{ x: 0, y: 0 },
		);
		const pointsFor = (kind: WorkPointKind) =>
			surfaces
				.filter((surface) => surface.kind === kind)
				.map((surface) => surface.position);

		expect(workPoints.bed).toEqual(pointsFor("bed"));
		expect(workPoints.quarry).toEqual(pointsFor("quarry"));
		expect(workPoints.fishing_spot).toEqual(pointsFor("fishing_spot"));
	});

	it("uses injected positions for a surface kind", () => {
		const trees = [
			{ x: 1150, y: 700 },
			{ x: 1250, y: 740 },
		];
		const { surfaces } = generateWorkSurfaces(
			createDefaultTerrain(),
			{ x: 0, y: 0 },
			{ tree: trees },
		);

		expect(
			surfaces
				.filter((surface) => surface.kind === "tree")
				.map((surface) => surface.position),
		).toEqual(trees);
	});
});
