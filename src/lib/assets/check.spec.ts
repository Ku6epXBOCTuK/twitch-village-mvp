import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { findMissingAssets } from "./check.js";
import { ASSETS, REQUIRED_ASSET_PATHS } from "./manifest.js";

test("every required asset is present in static", () => {
	const root = fileURLToPath(new URL("../../../static/", import.meta.url));

	expect(findMissingAssets(root)).toEqual([]);
});

test("a missing file and a directory with an asset name are reported", () => {
	const root = mkdtempSync(join(tmpdir(), "twitch-village-assets-"));
	try {
		const directory = ASSETS.trees.small;
		const missing = ASSETS.player.base;
		for (const path of REQUIRED_ASSET_PATHS) {
			const target = join(root, path);
			if (path === missing) continue;
			mkdirSync(dirname(target), { recursive: true });
			if (path === directory) {
				mkdirSync(target, { recursive: true });
			} else {
				writeFileSync(target, "");
			}
		}

		expect(findMissingAssets(root).sort()).toEqual([missing, directory].sort());
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
