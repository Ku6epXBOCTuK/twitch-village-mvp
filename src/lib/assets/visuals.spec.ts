import { expect, test } from "vitest";
import { PLACE_KINDS, type PlaceKind } from "#lib/domain/catalog.js";
import { makeGameAssets } from "#lib/game/testing.js";
import { REQUIRED_ASSET_PATHS } from "./manifest.js";
import { PLACE_VISUALS, VISUAL_IDS, VISUAL_PATHS } from "./visuals.js";

const cropsOf = (id: PlaceKind) =>
	PLACE_VISUALS[id].frames.map((frame) =>
		"width" in frame
			? {
					x: frame.x,
					y: frame.y,
					width: frame.width,
					height: frame.height,
				}
			: null,
	);

test("catalog covers every place and every path is required", () => {
	expect([...VISUAL_IDS].sort()).toEqual([...PLACE_KINDS].sort());
	for (const path of VISUAL_PATHS) {
		expect(REQUIRED_ASSET_PATHS).toContain(path);
	}
});

test("place frames keep the original geometry", () => {
	expect(cropsOf("tree")).toEqual([
		{ x: 64, y: 0, width: 64, height: 80 },
		{ x: 32, y: 0, width: 32, height: 48 },
		{ x: 64, y: 0, width: 32, height: 48 },
	]);
	expect(cropsOf("quarry")).toEqual([
		{ x: 0, y: 0, width: 16, height: 16 },
		{ x: 0, y: 16, width: 16, height: 16 },
		{ x: 0, y: 32, width: 16, height: 16 },
	]);
	expect(cropsOf("bed")).toEqual([{ x: 0, y: 0, width: 16, height: 16 }]);
	expect(cropsOf("kitchen")).toEqual([{ x: 0, y: 0, width: 24, height: 48 }]);
	expect(cropsOf("river")).toEqual([]);
	expect(cropsOf("campfire")).toEqual([]);
});

test("test assets follow the visual catalog", () => {
	expect(Object.keys(makeGameAssets().visuals)).toEqual(VISUAL_IDS);
});
