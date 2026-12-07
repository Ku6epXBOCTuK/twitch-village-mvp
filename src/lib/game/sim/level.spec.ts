import { describe, expect, it } from "vitest";
import { WELL_POSITION } from "./config.js";
import { buildLevel, createLevel } from "./level.js";
import type { PlaceInstance } from "./places.js";
import { createDefaultTerrain, createRng, generateMap } from "./tiles/index.js";

describe("createLevel", () => {
	it("keeps the terrain it was given", () => {
		const terrain = createDefaultTerrain();
		const level = createLevel(terrain, { x: 0, y: 0 });

		expect(level.terrain).toBe(terrain);
		expect(
			level.places.filter((place) => place.kind === "tree").length,
		).toBeGreaterThan(40);
	});

	it("provides a well next to the campfire", () => {
		const level = createLevel(createDefaultTerrain(), { x: 0, y: 0 });
		const well = level.places.find((place) => place.kind === "well");

		expect(well).toMatchObject({
			id: "well:0",
			position: WELL_POSITION,
		});
	});

	it("derives place points and home from the places", () => {
		const kitchen = { x: 10, y: 20 };
		const campfire = { x: 30, y: 40 };
		const places: PlaceInstance[] = [
			{
				id: "kitchen:extra",
				kind: "kitchen",
				position: kitchen,
				variant: 0,
				scale: 1,
			},
			{
				id: "campfire:extra",
				kind: "campfire",
				position: campfire,
				variant: 0,
				scale: 1,
			},
		];
		const level = buildLevel({ terrain: createDefaultTerrain(), places });

		expect(level.placePoints.kitchen).toEqual([kitchen]);
		expect(level.placePoints.campfire).toEqual([campfire]);
		expect(level.home).toEqual(campfire);
	});

	it("derives place points from the generated places", () => {
		const level = createLevel(createDefaultTerrain(), { x: 0, y: 0 });
		const positions = (kind: "quarry" | "bed") =>
			level.places
				.filter((place) => place.kind === kind)
				.map((place) => place.position);

		expect(level.placePoints.bed).toEqual(positions("bed"));
		expect(level.placePoints.quarry).toEqual(positions("quarry"));
	});

	it("uses the terrain size as the forest bounds", () => {
		const terrain = generateMap(4, 4, createRng(1));

		expect(
			createLevel(terrain, { x: 0, y: 0 }).places.filter(
				(place) => place.kind === "tree",
			),
		).toHaveLength(0);
	});
});
