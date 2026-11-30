import {
	BACKGROUND_STRIP_HEIGHT,
	DESIGN_HEIGHT,
	DESIGN_WIDTH,
} from "./config.js";
import type { Position, Size } from "./types.js";

export type WidgetMode = "active" | "background";

export interface ViewportRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface WidgetLayout {
	mode: WidgetMode;
	screen: Size;
	content: ViewportRect;
	readonly design: Size;
	scale: number;
	offset: Position;
	windowCenter: Position;
	contentCenter: Position;
}

export function createLayout(
	screen: Size,
	mode: WidgetMode = "active",
	design: Size = { width: DESIGN_WIDTH, height: DESIGN_HEIGHT },
): WidgetLayout {
	const layout: WidgetLayout = {
		mode,
		screen: { width: screen.width, height: screen.height },
		content: { x: 0, y: 0, width: 0, height: 0 },
		design: { ...design },
		scale: 1,
		offset: { x: 0, y: 0 },
		windowCenter: { x: 0, y: 0 },
		contentCenter: { x: 0, y: 0 },
	};
	applyLayout(layout);
	return layout;
}

function applyLayout(layout: WidgetLayout): void {
	const screenWidth = Math.max(1, layout.screen.width);
	const screenHeight = Math.max(1, layout.screen.height);
	layout.scale = Math.min(
		screenWidth / layout.design.width,
		screenHeight / layout.design.height,
	);
	if (layout.mode === "background") {
		const stripHeight = Math.round(BACKGROUND_STRIP_HEIGHT * layout.scale);
		layout.content = {
			x: 0,
			y: screenHeight - stripHeight,
			width: screenWidth,
			height: stripHeight,
		};
	} else {
		layout.content = { x: 0, y: 0, width: screenWidth, height: screenHeight };
	}
	layout.windowCenter = { x: screenWidth / 2, y: screenHeight / 2 };
	layout.contentCenter = {
		x: layout.content.x + layout.content.width / 2,
		y: layout.content.y + layout.content.height / 2,
	};
	layout.offset = {
		x: layout.contentCenter.x - layout.windowCenter.x,
		y: layout.contentCenter.y - layout.windowCenter.y,
	};
}

export function syncScreen(layout: WidgetLayout, screen: Size): void {
	layout.screen.width = screen.width;
	layout.screen.height = screen.height;
	applyLayout(layout);
}

export function setWidgetMode(layout: WidgetLayout, mode: WidgetMode): void {
	layout.mode = mode;
	applyLayout(layout);
}

export function toggleWidgetMode(layout: WidgetLayout): void {
	setWidgetMode(layout, layout.mode === "background" ? "active" : "background");
}

export function toWindow(layout: WidgetLayout, point: Position): Position {
	return { x: point.x + layout.offset.x, y: point.y + layout.offset.y };
}
