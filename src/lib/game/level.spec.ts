import { describe, expect, it } from "vitest";
import { createLevel } from "./level.js";
import { createDefaultTerrain, createRng, generateMap } from "./tiles/index.js";

describe("createLevel", () => {
	it("keeps the terrain it was given", () => {
		const terrain = createDefaultTerrain();
		const level = createLevel(terrain, { x: 0, y: 0 });

		expect(level.terrain).toBe(terrain);
		expect(level.forest.length).toBeGreaterThan(40);
	});

	it("uses the terrain size as the forest bounds", () => {
		const terrain = generateMap(4, 4, createRng(1));

		expect(createLevel(terrain, { x: 0, y: 0 }).forest).toHaveLength(0);
	});
});
