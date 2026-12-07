import type { PlaceKind } from "#lib/domain/catalog.js";
import {
	EFFECT_ZOOM_DURATION,
	FOCUS_PHASES,
	FOCUS_SHADE_ALPHA,
} from "../sim/config.js";
import { playPixelfx, requestFocus, shadeBackground } from "./actions.js";
import type { EffectDefinition } from "./types.js";

function createFireEffect(): EffectDefinition {
	return {
		playback: "ambient",
		phases: [
			{
				duration: Number.POSITIVE_INFINITY,
				actions: [playPixelfx({ fx: "fire/campfire", fit: "world" })],
			},
		],
	};
}

export const gameEffects = {
	campfire: createFireEffect(),
	focusViewer: {
		playback: "exclusive",
		phases: [
			{
				duration: FOCUS_PHASES[0],
				actions: [requestFocus()],
			},
			{
				duration: FOCUS_PHASES[1],
				actions: [shadeBackground(FOCUS_SHADE_ALPHA, EFFECT_ZOOM_DURATION)],
			},
			{
				duration: FOCUS_PHASES[2],
				actions: [
					playPixelfx({
						fx: "transitions/star-iris",
						fit: "screen",
						focusOnTarget: true,
					}),
				],
			},
			{
				duration: FOCUS_PHASES[3],
				actions: [shadeBackground(0, EFFECT_ZOOM_DURATION)],
			},
			{
				duration: FOCUS_PHASES[4],
				actions: [],
			},
		],
	},
} as const satisfies Record<string, EffectDefinition>;

export const campfireEffect: EffectDefinition = gameEffects.campfire;
export const focusViewerEffect: EffectDefinition = gameEffects.focusViewer;

export const PLACE_EFFECTS: Partial<Record<PlaceKind, EffectDefinition>> = {
	campfire: campfireEffect,
};
