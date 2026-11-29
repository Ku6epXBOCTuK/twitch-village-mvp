import {
	CAMERA_DRIFT_PAN,
	CAMERA_DRIFT_ZOOM,
	CAMERA_DRIFT_ZOOM_TIME,
	EFFECT_PAN_DURATION,
	EFFECT_ZOOM_DURATION,
	FOCUS_SHADE_ALPHA,
	FOCUS_ZOOM,
	STAR_IRIS_DURATION,
} from "../config.js";
import {
	panHome,
	panToTarget,
	playPixelfx,
	shadeBackground,
	zoomRelative,
	zoomTo,
} from "./actions.js";
import type { EffectDefinition } from "./types.js";

export const gameEffects = {
	campfire: {
		ambient: true,
		phases: [
			{
				duration: Number.POSITIVE_INFINITY,
				actions: [playPixelfx({ fx: "fire/campfire", fit: "world" })],
			},
		],
	},
	cameraDrift: {
		phases: [
			{
				duration: CAMERA_DRIFT_PAN,
				actions: [
					panToTarget(CAMERA_DRIFT_PAN),
					zoomRelative(CAMERA_DRIFT_ZOOM, CAMERA_DRIFT_ZOOM_TIME),
				],
			},
			{ duration: Number.POSITIVE_INFINITY, actions: [] },
		],
	},
	focusViewer: {
		phases: [
			{
				duration: EFFECT_PAN_DURATION,
				actions: [panToTarget(EFFECT_PAN_DURATION)],
			},
			{
				duration: EFFECT_ZOOM_DURATION,
				actions: [
					zoomTo(FOCUS_ZOOM, EFFECT_ZOOM_DURATION),
					shadeBackground(FOCUS_SHADE_ALPHA, EFFECT_ZOOM_DURATION),
				],
			},
			{
				duration: STAR_IRIS_DURATION,
				actions: [
					playPixelfx({
						fx: "transitions/star-iris",
						fit: "screen",
						focusOnTarget: true,
					}),
				],
			},
			{
				duration: EFFECT_ZOOM_DURATION,
				actions: [
					zoomTo("home", EFFECT_ZOOM_DURATION),
					shadeBackground(0, EFFECT_ZOOM_DURATION),
				],
			},
			{
				duration: EFFECT_PAN_DURATION,
				actions: [panHome(EFFECT_PAN_DURATION)],
			},
		],
	},
} as const satisfies Record<string, EffectDefinition>;

export const campfireEffect: EffectDefinition = gameEffects.campfire;
export const cameraDriftEffect: EffectDefinition = gameEffects.cameraDrift;
export const focusViewerEffect: EffectDefinition = gameEffects.focusViewer;
