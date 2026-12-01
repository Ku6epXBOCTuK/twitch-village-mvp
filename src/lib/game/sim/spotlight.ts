import { VIEWER_LABEL_FONT_SIZE } from "./config.js";
import type { Viewport } from "../runtime/ports.js";
import type { Position } from "./types.js";

export const SPOTLIGHT_HEIGHT_RATIO = 0.42;
export const SPOTLIGHT_LABEL_GAP = 8;
export const SPOTLIGHT_HOLE_MARGIN = 12;

export interface SpotlightMetrics {
	center: Position;
	displayHeight: number;
	labelScale: number;
	holeRadius: number;
}

export function spotlightDisplayHeight(viewport: Viewport): number {
	return (
		SPOTLIGHT_HEIGHT_RATIO * viewport.screen.height * viewport.layout.scale
	);
}

export function spotlightHoleRadius(viewport: Viewport): number {
	return spotlightDisplayHeight(viewport) / 2 + SPOTLIGHT_HOLE_MARGIN;
}

export function spotlightLabelFontSize(viewport: Viewport): number {
	return VIEWER_LABEL_FONT_SIZE * viewport.layout.scale;
}
