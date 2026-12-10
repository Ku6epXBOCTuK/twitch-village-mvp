import { expect, test } from "vitest";
import { PLACE_KINDS } from "#lib/domain/catalog.js";
import { makeGameAssets } from "#lib/game/testing.js";
import { REQUIRED_ASSET_PATHS } from "./manifest.js";
import { VISUAL_IDS, VISUAL_PATHS } from "./visuals.js";

test("catalog covers every place and every path is required", () => {
	expect([...VISUAL_IDS].sort()).toEqual([...PLACE_KINDS].sort());
	for (const path of VISUAL_PATHS) {
		expect(REQUIRED_ASSET_PATHS).toContain(path);
	}
});

test("test assets follow the visual catalog", () => {
	expect(Object.keys(makeGameAssets().visuals)).toEqual(VISUAL_IDS);
});
