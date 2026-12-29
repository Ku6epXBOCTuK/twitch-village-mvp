import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { type AssetIssue, assertAssets, findAssetIssues } from "./check.ts";
import {
	ASSETS,
	REQUIRED_ASSET_PATHS,
	SEASON_PLACE_VISUAL_OVERRIDES,
} from "./manifest.ts";
import { PLACE_VISUALS } from "./visuals.ts";

const roots: string[] = [];

function makeRoot(): string {
	const root = mkdtempSync(join(tmpdir(), "twitch-village-assets-"));
	roots.push(root);
	const exactSizes = new Map<string, [number, number]>([
		[ASSETS.tiles.sandAtlas, [256, 160]],
		[ASSETS.tiles.waterAtlas, [48, 80]],
		[ASSETS.tiles.beachAtlas, [480, 48]],
		[ASSETS.tiles.sandDecor, [48, 16]],
		[ASSETS.tiles.waterDecor, [48, 16]],
		[ASSETS.tiles.grassMiddle, [16, 16]],
		[ASSETS.tiles.sandMiddle, [16, 16]],
		[ASSETS.tiles.waterMiddle, [16, 16]],
		[ASSETS.tiles.winterGrass, [128, 80]],
		[SEASON_PLACE_VISUAL_OVERRIDES.winter.campfire.frames[0].path, [192, 144]],
		[ASSETS.winterDecor.gingerbreadHouse, [80, 112]],
	]);
	for (const path of REQUIRED_ASSET_PATHS) {
		const target = join(root, path);
		mkdirSync(dirname(target), { recursive: true });
		const [width, height] = exactSizes.get(path) ?? [4096, 4096];
		const png = Buffer.alloc(24);
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png);
		png.writeUInt32BE(width, 16);
		png.writeUInt32BE(height, 20);
		writeFileSync(target, png);
	}
	return root;
}

afterEach(() => {
	for (const root of roots.splice(0)) {
		rmSync(root, { recursive: true, force: true });
	}
});

test("a complete pack with valid geometry passes", () => {
	expect(findAssetIssues(makeRoot())).toEqual([]);
});

test("a missing file and a directory with an asset name are reported", () => {
	const root = makeRoot();
	const directory = ASSETS.animals.chicken;
	const missing = ASSETS.player.base;
	rmSync(join(root, missing));
	const chicken = join(root, directory);
	rmSync(chicken);
	mkdirSync(chicken, { recursive: true });

	const pathOf = (issue: AssetIssue) =>
		issue.kind === "out-of-bounds" ? issue.rect.path : issue.path;
	const issues = findAssetIssues(root);
	expect(issues.map((issue) => [issue.kind, pathOf(issue)])).toEqual(
		expect.arrayContaining([
			["missing", missing],
			["missing", directory],
		]),
	);
	expect(() => assertAssets(root)).toThrow(missing);
	expect(() => assertAssets(root)).toThrow(directory);
});

test("a frame outside its image is reported", () => {
	const root = makeRoot();
	const path = PLACE_VISUALS.tree.frames[0].path;
	const png = Buffer.alloc(24);
	Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png);
	png.writeUInt32BE(64, 16);
	png.writeUInt32BE(80, 20);
	writeFileSync(join(root, path), png);

	expect(findAssetIssues(root)).toEqual([
		{
			kind: "out-of-bounds",
			rect: { path, x: 64, y: 0, width: 64, height: 80 },
		},
	]);
});

test("a file that is not a PNG is reported", () => {
	const root = makeRoot();
	const path = ASSETS.tiles.waterMiddle;
	writeFileSync(join(root, path), "not a png");
	expect(findAssetIssues(root)).toEqual([{ kind: "invalid-png", path }]);
});
