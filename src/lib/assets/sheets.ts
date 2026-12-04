import { ASSETS } from "./manifest.js";

const COLUMNS = 6;

const range = (from: number, to: number) =>
	Array.from({ length: to - from + 1 }, (_, i) => from + i);

const rowFrames = (row: number) =>
	range(0, COLUMNS - 1).map((column) => row * COLUMNS + column);

export const PLAYER_LAYER_PATHS = {
	outfit: [
		ASSETS.player.base,
		ASSETS.playerLayers.shoes,
		ASSETS.playerLayers.pants,
		ASSETS.playerLayers.shirt,
		ASSETS.playerLayers.hair,
		ASSETS.playerLayers.hands,
	],
	underTool: ASSETS.playerTools.under,
	overTool: ASSETS.playerTools.top,
} as const;

export const PLAYER_ACTIONS = [
	"chop",
	"mine",
	"farm",
	"water",
	"fish",
] as const;

export type PlayerAction = (typeof PLAYER_ACTIONS)[number];

export type PlayerView = "side" | "front" | "back";

export interface PlayerActionClip {
	frames: readonly number[];
	tools: boolean;
}

export interface PlayerViewClips {
	idle: readonly number[];
	walk: readonly number[];
	actions: Record<PlayerAction, PlayerActionClip>;
}

export const PLAYER_FISH_PHASES = [
	{ id: "cast", name: "Заброс удочки", frames: rowFrames(45) },
	{ id: "pull", name: "Вытягивание рыбы", frames: rowFrames(48) },
] as const;

export type PlayerFishPhase = (typeof PLAYER_FISH_PHASES)[number]["id"];

const SIDE_CLIPS: PlayerViewClips = {
	idle: rowFrames(1),
	walk: rowFrames(4),
	actions: {
		chop: { frames: rowFrames(33), tools: true },
		mine: { frames: rowFrames(36), tools: true },
		farm: { frames: rowFrames(39), tools: true },
		water: { frames: rowFrames(42), tools: true },
		fish: { frames: PLAYER_FISH_PHASES[0].frames, tools: true },
	},
};

export const PLAYER_VIEWS: Record<
	PlayerView,
	Partial<Omit<PlayerViewClips, "actions">> & {
		actions?: Partial<Record<PlayerAction, PlayerActionClip>>;
	}
> = {
	side: SIDE_CLIPS,
	front: {},
	back: {},
};

export const playerClips = (view: PlayerView): PlayerViewClips => {
	const clips = PLAYER_VIEWS[view];
	return {
		idle: clips.idle ?? SIDE_CLIPS.idle,
		walk: clips.walk ?? SIDE_CLIPS.walk,
		actions: Object.fromEntries(
			PLAYER_ACTIONS.map((action) => [
				action,
				clips.actions?.[action] ?? SIDE_CLIPS.actions[action],
			]),
		) as Record<PlayerAction, PlayerActionClip>,
	};
};

export const PLAYER_SHEET = {
	path: ASSETS.player.base,
	frameSize: 64,
	stride: 64,
	inset: 0,
	columns: COLUMNS,
	rows: 56,
	clips: {
		idle: SIDE_CLIPS.idle,
		walk: SIDE_CLIPS.walk,
	},
	actionClips: SIDE_CLIPS.actions,
	fishPhases: PLAYER_FISH_PHASES,
} as const;

export type PlayerClip = keyof typeof PLAYER_SHEET.clips;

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
