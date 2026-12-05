import {
	PLAYER_ACTION_IDS,
	PLAYER_ACTIONS,
	type PlayerAction,
} from "#lib/domain/player-actions.js";
import { TILE_SIZE } from "./tiles/types.js";
import type { Position, WorkPointKind } from "./types.js";

export {
	BACKGROUND_STRIP_HEIGHT,
	DESIGN_HEIGHT,
	DESIGN_WIDTH,
} from "../runtime/layout.js";

export const VIEWER_LABEL_FONT_SIZE = 12;

export const VIEWER_WIDTH = 32;
export const VIEWER_HEIGHT = 32;
export const VIEWER_SCALE = 2;
export const VIEWER_GROUND_MARGIN = 16;

export const WALK_EDGE_MARGIN = 8;
export const WALK_MIN_SPEED = 20;
export const WALK_MAX_SPEED = 70;
export const WALK_MIN_TURN_TIME = 1;
export const WALK_MAX_TURN_TIME = 4;

export const WORK_WALK_SPEED = 90;
export const WORK_ARRIVE_DISTANCE = 4;
export const BED_POINTS: Position[] = [
	{ x: 1628, y: 748 },
	{ x: 1688, y: 748 },
	{ x: 1748, y: 748 },
	{ x: 1628, y: 808 },
	{ x: 1688, y: 808 },
	{ x: 1748, y: 808 },
];
export const QUARRY_POINTS: Position[] = [
	{ x: 1628, y: 1088 },
	{ x: 1688, y: 1088 },
	{ x: 1748, y: 1088 },
	{ x: 1628, y: 1148 },
	{ x: 1688, y: 1148 },
	{ x: 1748, y: 1148 },
];
export const FISHING_POINTS: Position[] = [{ x: 2304, y: 928 }];

export const WORK_POINT_GROUPS: Record<WorkPointKind, Position[]> = {
	bed: BED_POINTS,
	quarry: QUARRY_POINTS,
	fishing_spot: FISHING_POINTS,
};
export const WATER_SOURCE_POSITION: Position = { x: 2368, y: 928 };
export const WELL_POSITION: Position = { x: 1520, y: 928 };
export const WORK_FETCH_WATER_DURATION = 5;
export const WORK_CAMPFIRE_DURATION = 10;
export const WORKER_MAX_STAMINA = 5;
const actionValues = <T>(read: (action: PlayerAction) => T) =>
	Object.fromEntries(
		PLAYER_ACTION_IDS.map((action) => [action, read(action)]),
	) as Record<PlayerAction, T>;

export const WORK_DURATION = actionValues(
	(action) => PLAYER_ACTIONS[action].duration,
);
export const WORK_INTEREST: Record<PlayerAction | "idle", number> = {
	...actionValues((action) => PLAYER_ACTIONS[action].interest),
	idle: 0,
};
export const CHOP_STANDOFF = 24;

export const VIEWER_TIMEOUT_MS = 12 * 60 * 60 * 1000;
export const VIEWER_LIMIT = 64;

export const ANIMAL_COUNT = 6;

export const MAP_BORDER_CELLS = 8;
export const MAP_CONTENT_WIDTH_CELLS = 160;
export const MAP_CONTENT_HEIGHT_CELLS = 100;
export const MAP_WIDTH_CELLS = MAP_CONTENT_WIDTH_CELLS + MAP_BORDER_CELLS * 2;
export const MAP_HEIGHT_CELLS = MAP_CONTENT_HEIGHT_CELLS + MAP_BORDER_CELLS * 2;
export const MAP_SEED = 20261125;
export const MAP_WIDTH_PX = MAP_WIDTH_CELLS * TILE_SIZE;
export const MAP_HEIGHT_PX = MAP_HEIGHT_CELLS * TILE_SIZE;
export const MAP_BORDER_PX = MAP_BORDER_CELLS * TILE_SIZE;

export const CAMPFIRE_POSITION = {
	x: MAP_WIDTH_PX / 2,
	y: MAP_HEIGHT_PX / 2,
};

export const SPAWN_RADIUS = 160;
export const CAMPFIRE_WANDER_INNER_RADIUS = 240;
export const CAMPFIRE_WANDER_OUTER_RADIUS = 960;
export const CAMPFIRE_WANDER_FREE_RADIUS = 480;
export const CAMPFIRE_WANDER_RETURN_RADIUS = 120;

export const EFFECT_PAN_DURATION = 0.5;
export const EFFECT_ZOOM_DURATION = 0.5;
export const CAMERA_DRIFT_PAN = 0.8;
export const CAMERA_DRIFT_ZOOM_TIME = 0.5;
export const CAMERA_DRIFT_ZOOM = 1.25;
export const FOCUS_ZOOM = 4;
export const FOCUS_SHADE_ALPHA = 0.65;
export const STAR_IRIS_DURATION = 2.2;
export const FOCUS_PHASES = [
	EFFECT_PAN_DURATION,
	EFFECT_ZOOM_DURATION,
	STAR_IRIS_DURATION,
	EFFECT_ZOOM_DURATION,
	EFFECT_PAN_DURATION,
] as const;
