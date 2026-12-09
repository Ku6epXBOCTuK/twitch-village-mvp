import { closeSync, openSync, readSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { TILE_SIZE } from "#lib/domain/tiles.ts";
import { BOUNDARY_VISUALS } from "./atlas.ts";
import { ASSETS, type AssetPath, REQUIRED_ASSET_PATHS } from "./manifest.ts";
import {
	ANIMAL_FRAMES,
	ANIMAL_SHEETS,
	PLAYER_LAYER_PATHS,
	PLAYER_SHEET,
} from "./sheets.ts";
import { PLACE_VISUALS } from "./visuals.ts";

interface PngSize {
	readonly width: number;
	readonly height: number;
}

interface AssetRect {
	readonly path: AssetPath;
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

interface ExactSize {
	readonly path: AssetPath;
	readonly width: number;
	readonly height: number;
}

export type AssetIssue =
	| { readonly kind: "missing"; readonly path: AssetPath }
	| { readonly kind: "invalid-png"; readonly path: AssetPath }
	| {
			readonly kind: "wrong-size";
			readonly path: AssetPath;
			readonly expected: PngSize;
			readonly actual: PngSize;
	  }
	| { readonly kind: "out-of-bounds"; readonly rect: AssetRect };

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function pngSize(file: string): PngSize | "missing" | "invalid" {
	try {
		if (!statSync(file).isFile()) return "missing";
	} catch {
		return "missing";
	}
	const descriptor = openSync(file, "r");
	try {
		const header = new Uint8Array(24);
		if (readSync(descriptor, header, 0, 24, 0) !== 24) return "invalid";
		if (PNG_SIGNATURE.some((byte, index) => header[index] !== byte)) {
			return "invalid";
		}
		const view = new DataView(header.buffer);
		return { width: view.getUint32(16), height: view.getUint32(20) };
	} finally {
		closeSync(descriptor);
	}
}

function playerRects(): AssetRect[] {
	const { columns, rows, stride, inset, frameSize } = PLAYER_SHEET;
	const width = (columns - 1) * stride + inset + frameSize;
	const height = (rows - 1) * stride + inset + frameSize;
	const paths = new Set<AssetPath>([
		...PLAYER_LAYER_PATHS.outfit,
		PLAYER_LAYER_PATHS.underTool,
		PLAYER_LAYER_PATHS.overTool,
	]);
	return [...paths].map((path) => ({
		path,
		x: inset,
		y: inset,
		width,
		height,
	}));
}

function animalRects(): AssetRect[] {
	const lastFrame = ANIMAL_FRAMES.count - 1;
	const column = lastFrame % ANIMAL_FRAMES.columns;
	const row = Math.floor(lastFrame / ANIMAL_FRAMES.columns);
	return Object.values(ANIMAL_SHEETS).map(({ path, origin }) => ({
		path,
		x: origin.x + column * ANIMAL_FRAMES.size,
		y: origin.y + row * ANIMAL_FRAMES.size,
		width: ANIMAL_FRAMES.size,
		height: ANIMAL_FRAMES.size,
	}));
}

function atlasGeometry(): {
	readonly rects: AssetRect[];
	readonly sizes: ExactSize[];
} {
	const rects: AssetRect[] = [];
	const sizes: ExactSize[] = [];
	for (const boundary of Object.values(BOUNDARY_VISUALS)) {
		sizes.push({
			path: boundary.image,
			width: boundary.width,
			height: boundary.height,
		});
		for (const role of Object.values(boundary.roles)) {
			if (!role) continue;
			rects.push({
				path: role.image ?? boundary.image,
				x: role.col * TILE_SIZE,
				y: role.row * TILE_SIZE,
				width: TILE_SIZE,
				height: TILE_SIZE,
			});
			if (role.image && role.width && role.height) {
				sizes.push({
					path: role.image,
					width: role.width,
					height: role.height,
				});
			}
		}
	}
	return { rects, sizes };
}

function visualRects(): AssetRect[] {
	return Object.values(PLACE_VISUALS).flatMap((visual) =>
		visual.frames.flatMap((frame) =>
			"width" in frame
				? [
						{
							path: frame.path,
							x: frame.x,
							y: frame.y,
							width: frame.width,
							height: frame.height,
						},
					]
				: [],
		),
	);
}

function describe(issue: AssetIssue): string {
	switch (issue.kind) {
		case "missing":
			return `  missing file: ${issue.path}`;
		case "invalid-png":
			return `  not a PNG: ${issue.path}`;
		case "wrong-size":
			return `  wrong size: ${issue.path} (expected ${issue.expected.width}x${issue.expected.height}, got ${issue.actual.width}x${issue.actual.height})`;
		case "out-of-bounds": {
			const { path, x, y, width, height } = issue.rect;
			return `  frame outside image: ${path} at ${x},${y} ${width}x${height}`;
		}
	}
}

export function findAssetIssues(staticRoot: string): AssetIssue[] {
	const issues: AssetIssue[] = [];
	const sizes = new Map<AssetPath, PngSize>();
	for (const path of REQUIRED_ASSET_PATHS) {
		const result = pngSize(resolve(staticRoot, path));
		if (result === "missing") {
			issues.push({ kind: "missing", path });
			continue;
		}
		if (result === "invalid") {
			issues.push({ kind: "invalid-png", path });
			continue;
		}
		sizes.set(path, result);
	}

	const atlas = atlasGeometry();
	const exactSizes: ExactSize[] = [
		...atlas.sizes,
		{
			path: ASSETS.tiles.grassMiddle,
			width: TILE_SIZE,
			height: TILE_SIZE,
		},
		{
			path: ASSETS.tiles.sandMiddle,
			width: TILE_SIZE,
			height: TILE_SIZE,
		},
		{
			path: ASSETS.tiles.waterMiddle,
			width: TILE_SIZE,
			height: TILE_SIZE,
		},
	];
	for (const expected of exactSizes) {
		const actual = sizes.get(expected.path);
		if (
			actual &&
			(actual.width !== expected.width || actual.height !== expected.height)
		) {
			issues.push({
				kind: "wrong-size",
				path: expected.path,
				expected,
				actual,
			});
		}
	}

	const rects = [
		...playerRects(),
		...animalRects(),
		...atlas.rects,
		...visualRects(),
	];
	for (const rect of rects) {
		const size = sizes.get(rect.path);
		if (
			size &&
			(rect.x < 0 ||
				rect.y < 0 ||
				rect.x + rect.width > size.width ||
				rect.y + rect.height > size.height)
		) {
			issues.push({ kind: "out-of-bounds", rect });
		}
	}
	return issues;
}

export function assertAssets(staticRoot: string): void {
	const issues = findAssetIssues(staticRoot);
	if (issues.length === 0) return;
	throw new Error(
		`Invalid assets:\n${issues.map((issue) => describe(issue)).join("\n")}`,
	);
}
