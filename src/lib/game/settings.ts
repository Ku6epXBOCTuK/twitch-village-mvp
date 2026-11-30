import { VIEWER_SCALE } from "./config.js";
import {
	type CameraDirectorSettings,
	DEFAULT_CAMERA_DIRECTOR,
	type InterestCurve,
} from "./interest/model.js";

export interface GameSettings {
	viewerScale: number;
	camera: CameraDirectorSettings;
}

export function defaultSettings(): GameSettings {
	return {
		viewerScale: VIEWER_SCALE,
		camera: { ...DEFAULT_CAMERA_DIRECTOR },
	};
}

export type GameSettingsOverrides = Partial<Omit<GameSettings, "camera">> & {
	camera?: Partial<CameraDirectorSettings>;
};

export const VIEWER_SCALE_MIN = 0.5;
export const VIEWER_SCALE_MAX = 6;
export const CAMERA_SLOT_MIN = 0.5;
export const CAMERA_SLOT_MAX = 60;

export function resolveSettings(
	overrides: GameSettingsOverrides = {},
): GameSettings {
	const defaults = defaultSettings();
	return {
		...defaults,
		...overrides,
		camera: { ...defaults.camera, ...overrides.camera },
	};
}

function readNumber(
	params: Pick<URLSearchParams, "get">,
	key: string,
	min: number,
	max: number,
): number | undefined {
	const raw = params.get(key);
	if (raw === null) return undefined;
	const value = Number(raw);
	if (!Number.isFinite(value)) return undefined;
	return Math.min(max, Math.max(min, value));
}

function readCurve(
	params: Pick<URLSearchParams, "get">,
): InterestCurve | undefined {
	const raw = params.get("cam_curve");
	return raw === "linear" || raw === "quadratic" || raw === "logarithmic"
		? raw
		: undefined;
}

export function parseSettings(
	params: Pick<URLSearchParams, "get">,
	base: GameSettings = defaultSettings(),
): GameSettings {
	const camera = { ...base.camera };
	camera.curve = readCurve(params) ?? camera.curve;
	camera.tau = readNumber(params, "cam_tau", 0.5, 60) ?? camera.tau;
	camera.noveltyFloor =
		readNumber(params, "cam_novelty_floor", 0, 1) ?? camera.noveltyFloor;
	camera.minInterest =
		readNumber(params, "cam_min_interest", 0, 1) ?? camera.minInterest;
	camera.minAttention =
		readNumber(params, "cam_min_attention", 0, 100) ?? camera.minAttention;
	camera.clusterRadius =
		readNumber(params, "cam_radius", 16, 1000) ?? camera.clusterRadius;
	camera.slot =
		readNumber(params, "cam_slot", CAMERA_SLOT_MIN, CAMERA_SLOT_MAX) ??
		camera.slot;
	camera.holdNovelty =
		readNumber(params, "cam_hold", 0, 1) ?? camera.holdNovelty;
	camera.preemptFactor =
		readNumber(params, "cam_preempt", 1, 10) ?? camera.preemptFactor;
	camera.chatGain =
		readNumber(params, "cam_chat_gain", 0, 5) ?? camera.chatGain;

	return {
		viewerScale:
			readNumber(params, "viewer_scale", VIEWER_SCALE_MIN, VIEWER_SCALE_MAX) ??
			base.viewerScale,
		camera,
	};
}
