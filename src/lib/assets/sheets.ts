import { ASSETS } from "./manifest.js";

const range = (from: number, to: number) =>
	Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const PLAYER_SHEET = {
	path: ASSETS.player.base,
	layers: Object.values(ASSETS.playerLayers),
	frameSize: 32,
	stride: 64,
	inset: 16,
	columns: 6,
	rows: 56,
	clips: {
		idleFront: range(0, 5),
		walkRight: range(24, 29),
	},
	actionClips: {
		chop: [240, 240, 240, 241],
		mine: [252, 252, 252, 253],
		farm: [264, 264, 264, 265],
		water: [282, 282, 282, 283],
		fish: [288, 288, 288, 289],
	},
} as const;

export type PlayerClip = keyof typeof PLAYER_SHEET.clips;
export type PlayerAction = keyof typeof PLAYER_SHEET.actionClips;

export const ANIMAL_FRAMES = {
	size: 32,
	columns: 4,
	count: 4,
} as const;

export const ANIMAL_SHEETS = {
	chicken: { path: ASSETS.animals.chicken, origin: { x: 0, y: 32 } },
	cow: { path: ASSETS.animals.cow, origin: { x: 0, y: 96 } },
	pig: { path: ASSETS.animals.pig, origin: { x: 0, y: 96 } },
	sheep: { path: ASSETS.animals.sheep, origin: { x: 0, y: 96 } },
} as const;
