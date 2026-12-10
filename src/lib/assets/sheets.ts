import { ENTITY_BASE_SIZE } from "#lib/domain/catalog.ts";
import {
	PLAYER_ACTION_IDS,
	type PlayerAction,
	WORK_ACTIONS,
	type WorkClipPlayback,
} from "#lib/domain/work.ts";
import { ASSETS } from "./manifest.ts";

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

export type PlayerView = "side" | "front" | "back";

export interface PlayerActionClip {
	frames: readonly number[];
	tools: boolean;
	playback: WorkClipPlayback;
}

export interface PlayerViewClips {
	idle: readonly number[];
	walk: readonly number[];
	actions: Record<PlayerAction, PlayerActionClip>;
}

const sideActionClips = PLAYER_ACTION_IDS.reduce(
	(clips, action) => {
		const { row, tools, kind, fps } = WORK_ACTIONS[action].clip;
		clips[action] = { frames: rowFrames(row), tools, playback: { kind, fps } };
		return clips;
	},
	{} as Record<PlayerAction, PlayerActionClip>,
);

// NOTE: cook reuses the farm row; the pack has no dedicated cooking clip.
const SIDE_CLIPS: PlayerViewClips = {
	idle: rowFrames(1),
	walk: rowFrames(4),
	actions: sideActionClips,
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
			PLAYER_ACTION_IDS.map((action) => [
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
} as const;

export type PlayerClip = keyof typeof PLAYER_SHEET.clips;

export const ANIMAL_FRAMES = {
	size: ENTITY_BASE_SIZE,
	columns: 4,
	count: 4,
} as const;

export const ANIMAL_SHEETS = {
	chicken: { path: ASSETS.animals.chicken, origin: { x: 0, y: 32 } },
	cow: { path: ASSETS.animals.cow, origin: { x: 0, y: 96 } },
	pig: { path: ASSETS.animals.pig, origin: { x: 0, y: 96 } },
	sheep: { path: ASSETS.animals.sheep, origin: { x: 0, y: 96 } },
} as const;
