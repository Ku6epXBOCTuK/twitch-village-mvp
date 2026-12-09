import { describe, expect, it } from "vitest";
import { ALL_TILES, BOUNDARIES, tileId } from "../sim/tiles/index.js";
import { getBoundaryVisual, getTileVisual } from "./tile-visuals.js";

describe("tile visuals", () => {
	it("resolves a visual for every tile definition", () => {
		for (const tile of ALL_TILES) {
			expect(getTileVisual(tile.id)).toBeDefined();
		}
	});

	it("places every boundary role on its atlas", () => {
		for (const boundary of BOUNDARIES) {
			const visual = getBoundaryVisual(boundary.id);
			for (const role of boundary.roles) {
				expect(visual.roles[role]).toBeDefined();
			}
		}
	});

	it("keeps sand roles in their atlas rows", () => {
		expect(getTileVisual(tileId("grass-sand", "edgeN"))).toMatchObject({
			col: 1,
			row: 5,
		});
	});
});
