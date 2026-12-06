import { describe, expect, it } from "vitest";
import { WELL_POSITION } from "./config.js";
import { createLevel } from "./level.js";
import { createDefaultTerrain, createRng, generateMap } from "./tiles/index.js";

describe("createLevel", () => {
	it("keeps the terrain it was given", () => {
		const terrain = createDefaultTerrain();
		const level = createLevel(terrain, { x: 0, y: 0 });

		expect(level.terrain).toBe(terrain);
		expect(
			level.surfaces.filter((item) => item.kind === "tree").length,
		).toBeGreaterThan(40);
	});

	it("provides a well source next to the campfire", () => {
		const level = createLevel(createDefaultTerrain(), { x: 0, y: 0 });
		const well = level.resourceSources.find((source) => source.kind === "well");

		expect(well).toMatchObject({
			id: "well:main",
			position: WELL_POSITION,
		});
	});

	it("derives work points from the generated surfaces", () => {
		const level = createLevel(createDefaultTerrain(), { x: 0, y: 0 });
		const positions = (kind: "tree" | "quarry" | "bed") =>
			level.surfaces
				.filter((item) => item.kind === kind)
				.map((item) => item.position);

		expect(level.workPoints.bed).toEqual(positions("bed"));
		expect(level.workPoints.quarry).toEqual(positions("quarry"));
	});

	it("uses the terrain size as the forest bounds", () => {
		const terrain = generateMap(4, 4, createRng(1));

		expect(
			createLevel(terrain, { x: 0, y: 0 }).surfaces.filter(
				(item) => item.kind === "tree",
			),
		).toHaveLength(0);
	});
});
