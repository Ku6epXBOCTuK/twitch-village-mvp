import { easeInOut } from "../runtime/easing.js";
import type { VisualCommand } from "../runtime/visual-command.js";
import {
	EFFECT_PAN_DURATION,
	EFFECT_ZOOM_DURATION,
	FOCUS_SHADE_ALPHA,
	STAR_IRIS_DURATION,
} from "./config.js";
import type { TimelineId } from "./timeline-ids.js";

export type CameraCommand =
	| { readonly op: "pan"; readonly to: "target" | "home" }
	| { readonly op: "zoom"; readonly to: "focus" | "map" };

export interface TimelineStep {
	readonly duration: number;
	readonly camera?: readonly CameraCommand[];
	readonly visuals?: readonly VisualCommand[];
}

export interface TimelineDefinition {
	readonly spotlight?: boolean;
	readonly steps: readonly TimelineStep[];
}

export const TIMELINES: Record<TimelineId, TimelineDefinition> = {
	focusViewer: {
		spotlight: true,
		steps: [
			{
				duration: EFFECT_PAN_DURATION,
				camera: [{ op: "pan", to: "target" }],
				visuals: [{ op: "shade", alpha: 0 }],
			},
			{
				duration: EFFECT_ZOOM_DURATION,
				camera: [{ op: "zoom", to: "focus" }],
				visuals: [{ op: "shade", alpha: FOCUS_SHADE_ALPHA }],
			},
			{
				duration: STAR_IRIS_DURATION,
				visuals: [
					{ op: "shade", alpha: FOCUS_SHADE_ALPHA },
					{
						op: "fx",
						id: "transitions/star-iris",
						fit: "screen",
						focus: true,
					},
				],
			},
			{
				duration: EFFECT_ZOOM_DURATION,
				camera: [{ op: "zoom", to: "map" }],
				visuals: [{ op: "shade", alpha: 0 }],
			},
			{
				duration: EFFECT_PAN_DURATION,
				camera: [{ op: "pan", to: "home" }],
			},
		],
	},
};

export interface TimelineSegment {
	readonly index: number;
	readonly progress: number;
}

export function totalDuration(definition: TimelineDefinition): number {
	let total = 0;
	for (const step of definition.steps) total += step.duration;
	return total;
}

export function segmentAt(
	definition: TimelineDefinition,
	elapsed: number,
): TimelineSegment {
	let rest = Math.max(0, elapsed);
	const last = definition.steps.length - 1;
	for (let index = 0; index <= last; index++) {
		const duration = definition.steps[index].duration;
		if (rest < duration || index === last) {
			return {
				index,
				progress: duration > 0 ? Math.min(rest / duration, 1) : 1,
			};
		}
		rest -= duration;
	}
	return { index: last, progress: 1 };
}

function isShade(
	command: VisualCommand,
): command is Extract<VisualCommand, { op: "shade" }> {
	return command.op === "shade";
}

function previousShadeAlpha(
	definition: TimelineDefinition,
	index: number,
): number {
	for (let step = index - 1; step >= 0; step--) {
		const shade = definition.steps[step].visuals?.find(isShade);
		if (shade) return shade.alpha;
	}
	return 0;
}

export function shadeAt(
	definition: TimelineDefinition,
	segment: number,
	progress: number,
): number {
	const from = previousShadeAlpha(definition, segment);
	const to = definition.steps[segment].visuals?.find(isShade)?.alpha ?? from;
	return from + (to - from) * easeInOut(progress);
}
