import { ASSETS, type AssetPath } from "./manifest.ts";
import type { VisualCrop } from "./visuals.ts";

const DECOR = ASSETS.winterDecor.decor;
const HOUSE = ASSETS.winterDecor.gingerbreadHouse;

function decorCrop(
	x: number,
	y: number,
	width = 16,
	height = 16,
	scale = 2,
): VisualCrop {
	return { path: DECOR, x, y, width, height, scale };
}

export const WINTER_TREE_DECOR_FRAMES: readonly VisualCrop[] = [
	decorCrop(0, 0),
	decorCrop(16, 0),
	decorCrop(32, 0),
	decorCrop(48, 0),
	decorCrop(0, 16),
	decorCrop(16, 16),
	decorCrop(32, 16),
	decorCrop(48, 16),
	decorCrop(0, 32),
	decorCrop(16, 32),
	decorCrop(32, 32),
	decorCrop(48, 32),
	decorCrop(0, 64),
	decorCrop(16, 64),
	decorCrop(32, 64),
	decorCrop(48, 64),
	decorCrop(0, 80),
	decorCrop(16, 80),
	decorCrop(32, 80),
	decorCrop(48, 80),
	decorCrop(0, 96),
	decorCrop(32, 96),
	decorCrop(64, 96),
	decorCrop(96, 80),
	decorCrop(112, 80),
	decorCrop(96, 96),
	decorCrop(112, 96),
	decorCrop(64, 112),
	decorCrop(80, 112),
	decorCrop(96, 112),
	decorCrop(112, 112),
];

export const WINTER_FIELD_DECOR_FRAMES: readonly VisualCrop[] = [
	...WINTER_TREE_DECOR_FRAMES,
	decorCrop(128, 0, 32, 32, 2),
	decorCrop(160, 0, 32, 32, 2),
	decorCrop(128, 80),
	decorCrop(160, 80),
];

export const WINTER_DECOR_LANDMARKS: readonly VisualCrop[] = [
	decorCrop(64, 0, 32, 48, 2),
	decorCrop(96, 0, 32, 48, 2),
	decorCrop(64, 48, 32, 32, 2),
	decorCrop(96, 48, 32, 32, 2),
	{ path: HOUSE, x: 0, y: 0, width: 80, height: 112, scale: 1.5 },
];

export const WINTER_DECOR_ALL_FRAMES: readonly VisualCrop[] = [
	...WINTER_FIELD_DECOR_FRAMES,
	...WINTER_DECOR_LANDMARKS,
];

export const WINTER_DECOR_PATHS: readonly AssetPath[] = [
	...new Set(WINTER_DECOR_ALL_FRAMES.map((frame) => frame.path)),
];
