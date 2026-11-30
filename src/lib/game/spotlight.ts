import { VIEWER_LABEL_FONT_SIZE } from "./config.js";
import type { WidgetLayout } from "./layout.js";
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

export function spotlightDisplayHeight(layout: WidgetLayout): number {
	return SPOTLIGHT_HEIGHT_RATIO * layout.screen.height * layout.scale;
}

export function spotlightHoleRadius(layout: WidgetLayout): number {
	return spotlightDisplayHeight(layout) / 2 + SPOTLIGHT_HOLE_MARGIN;
}

export function spotlightLabelFontSize(layout: WidgetLayout): number {
	return VIEWER_LABEL_FONT_SIZE * layout.scale;
}
