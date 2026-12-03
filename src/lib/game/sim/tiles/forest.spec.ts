import { describe, expect, it } from "vitest";
import { generateForest } from "./forest.js";
import { createDefaultTerrain, createRng } from "./generate.js";
import { TILE_SIZE } from "./types.js";

const terrain = createDefaultTerrain();
const bounds = { width: terrain.width, height: terrain.height };

describe("generateForest", () => {
	it("fills the top-left corner with a repeatable forest", () => {
		const first = generateForest(bounds, { x: 0, y: 0 }, createRng(7), terrain);
		const second = generateForest(
			bounds,
			{ x: 0, y: 0 },
			createRng(7),
			terrain,
		);

		expect(first).toEqual(second);
		const halfWidth = (bounds.width * TILE_SIZE) / 2;
		const halfHeight = (bounds.height * TILE_SIZE) / 2;
		expect(first.length).toBeGreaterThan(40);
		expect(
			first.every((tree) => tree.x < halfWidth && tree.y < halfHeight),
		).toBe(true);
	});

	it("shifts the forest into the visible part of the map", () => {
		const origin = { x: 640, y: 440 };
		const trees = generateForest(bounds, origin, undefined, terrain);

		expect(trees.length).toBeGreaterThan(30);
		expect(Math.min(...trees.map((tree) => tree.x))).toBeGreaterThan(origin.x);
		expect(Math.min(...trees.map((tree) => tree.y))).toBeGreaterThan(origin.y);
	});

	it("keeps every tree inside the given bounds", () => {
		const trees = generateForest({ width: 8, height: 6 }, { x: 0, y: 0 });

		expect(trees).toHaveLength(0);
		expect(
			generateForest(bounds, { x: 640, y: 440 }, undefined, terrain).every(
				(tree) =>
					Math.floor(tree.x / TILE_SIZE) >= 0 &&
					Math.floor(tree.x / TILE_SIZE) < terrain.width &&
					Math.floor(tree.y / TILE_SIZE) >= 0 &&
					Math.floor(tree.y / TILE_SIZE) < terrain.height,
			),
		).toBe(true);
	});

	it("does not place trees on water", () => {
		const trees = generateForest(bounds, { x: 0, y: 0 }, createRng(7), terrain);
		expect(
			trees.every((tree) => {
				const cellX = Math.floor(tree.x / TILE_SIZE);
				const cellY = Math.floor(tree.y / TILE_SIZE);
				return terrain.cells[cellY * terrain.width + cellX] !== "water";
			}),
		).toBe(true);
	});
});
