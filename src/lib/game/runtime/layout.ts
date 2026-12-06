import type { Position, Size } from "#lib/domain/geometry.js";

export const DESIGN_WIDTH = 1920;
export const DESIGN_HEIGHT = 1080;
export const BACKGROUND_STRIP_HEIGHT = 320;

export type WidgetMode = "active" | "background";

export interface ViewportRect {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

export interface LayoutView {
	readonly mode: WidgetMode;
	readonly content: Readonly<ViewportRect>;
	readonly design: Readonly<Size>;
	readonly scale: number;
	readonly offset: Readonly<Position>;
	readonly windowCenter: Readonly<Position>;
	readonly contentCenter: Readonly<Position>;
}

export const DEFAULT_DESIGN: Readonly<Size> = {
	width: DESIGN_WIDTH,
	height: DESIGN_HEIGHT,
};

export function deriveLayout(
	screen: Size,
	mode: WidgetMode = "active",
	design: Readonly<Size> = DEFAULT_DESIGN,
): LayoutView {
	const screenWidth = Math.max(1, screen.width);
	const screenHeight = Math.max(1, screen.height);
	const scale = Math.min(
		screenWidth / design.width,
		screenHeight / design.height,
	);
	const content: ViewportRect =
		mode === "background"
			? (() => {
					const stripHeight = Math.round(BACKGROUND_STRIP_HEIGHT * scale);
					return {
						x: 0,
						y: screenHeight - stripHeight,
						width: screenWidth,
						height: stripHeight,
					};
				})()
			: { x: 0, y: 0, width: screenWidth, height: screenHeight };
	const windowCenter: Position = { x: screenWidth / 2, y: screenHeight / 2 };
	const contentCenter: Position = {
		x: content.x + content.width / 2,
		y: content.y + content.height / 2,
	};
	return {
		mode,
		content,
		design: { width: design.width, height: design.height },
		scale,
		offset: {
			x: contentCenter.x - windowCenter.x,
			y: contentCenter.y - windowCenter.y,
		},
		windowCenter,
		contentCenter,
	};
}

export function toWindow(
	layout: Readonly<LayoutView>,
	point: Position,
): Position {
	return { x: point.x + layout.offset.x, y: point.y + layout.offset.y };
}
