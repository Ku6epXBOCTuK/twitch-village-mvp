import type { PlaceKind } from "#lib/domain/catalog.js";
import {
	PLAYER_ACTION_IDS,
	type PlayerAction,
	WORK_ACTIONS,
} from "#lib/domain/work.js";
import type { PlacementArea } from "./tiles/placement.js";
import { TILE_SIZE } from "./tiles/types.js";
import type { Position } from "./types.js";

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
export const WATER_SOURCE_POSITION: Position = { x: 2368, y: 928 };
export const WELL_POSITION: Position = { x: 1520, y: 928 };
const actionValues = <T>(read: (action: PlayerAction) => T) =>
	Object.fromEntries(
		PLAYER_ACTION_IDS.map((action) => [action, read(action)]),
	) as Record<PlayerAction, T>;

export const WORK_DURATION = actionValues(
	(action) => WORK_ACTIONS[action].duration,
);
export const WORK_INTEREST: Record<PlayerAction | "idle", number> = {
	...actionValues((action) => WORK_ACTIONS[action].interest),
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

export const CAMPFIRE_POSITION: Position = {
	x: MAP_WIDTH_PX / 2,
	y: MAP_HEIGHT_PX / 2,
};

export const KITCHEN_POSITION: Position = {
	x: CAMPFIRE_POSITION.x - 160,
	y: CAMPFIRE_POSITION.y,
};

export interface PlaceLayoutSpec {
	readonly seed: number;
	readonly variants: number;
	readonly scaleMin: number;
	readonly scaleMax: number;
	readonly layout:
		| { readonly kind: "scatter"; readonly area: PlacementArea }
		| { readonly kind: "grid"; readonly area: PlacementArea }
		| { readonly kind: "fixed"; readonly positions: readonly Position[] };
}

export const PLACE_LAYOUTS: Record<PlaceKind, PlaceLayoutSpec> = {
	tree: {
		layout: {
			kind: "scatter",
			area: {
				origin: { x: 3 * TILE_SIZE, y: 7.5 * TILE_SIZE },
				columns: 12,
				rows: 8,
				step: 3.5 * TILE_SIZE,
				jitter: 0.6 * TILE_SIZE,
				skipChance: 0.12,
				edgeSkipChance: 0.4,
			},
		},
		seed: 0x466f7265,
		variants: 3,
		scaleMin: 1,
		scaleMax: 1.4,
	},
	quarry: {
		layout: {
			kind: "scatter",
			area: {
				origin: { x: 1500, y: 960 },
				columns: 3,
				rows: 2,
				step: 60,
				jitter: 20,
			},
		},
		seed: 0x0f7265,
		variants: 3,
		scaleMin: 3,
		scaleMax: 3,
	},
	bed: {
		layout: {
			kind: "grid",
			area: {
				origin: { x: 1500, y: 620 },
				columns: 3,
				rows: 2,
				step: 60,
			},
		},
		seed: 0,
		variants: 1,
		scaleMin: 4,
		scaleMax: 4,
	},
	fishing_spot: {
		layout: { kind: "fixed", positions: [{ x: 2304, y: 928 }] },
		seed: 0,
		variants: 1,
		scaleMin: 1,
		scaleMax: 1,
	},
	well: {
		layout: { kind: "fixed", positions: [{ ...WELL_POSITION }] },
		seed: 0,
		variants: 1,
		scaleMin: 1,
		scaleMax: 1,
	},
	river: {
		layout: { kind: "fixed", positions: [{ ...WATER_SOURCE_POSITION }] },
		seed: 0,
		variants: 1,
		scaleMin: 1,
		scaleMax: 1,
	},
	campfire: {
		layout: { kind: "fixed", positions: [{ ...CAMPFIRE_POSITION }] },
		seed: 0,
		variants: 1,
		scaleMin: 1,
		scaleMax: 1,
	},
	kitchen: {
		layout: { kind: "fixed", positions: [{ ...KITCHEN_POSITION }] },
		seed: 0,
		variants: 1,
		scaleMin: 1,
		scaleMax: 1,
	},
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
