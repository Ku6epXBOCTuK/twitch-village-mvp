import { describe, expect, it } from "vitest";
import {
	BACKGROUND_STRIP_HEIGHT,
	DESIGN_HEIGHT,
	DESIGN_WIDTH,
} from "./config.js";
import {
	createLayout,
	setWidgetMode,
	syncScreen,
	toggleWidgetMode,
	toWindow,
} from "./layout.js";

const design = { width: DESIGN_WIDTH, height: DESIGN_HEIGHT };
const center = { x: DESIGN_WIDTH / 2, y: DESIGN_HEIGHT / 2 };

describe("widget layout", () => {
	it("active mode fills the whole window", () => {
		const layout = createLayout(design, "active");
		expect(layout.content).toEqual({
			x: 0,
			y: 0,
			width: DESIGN_WIDTH,
			height: DESIGN_HEIGHT,
		});
		expect(layout.offset).toEqual({ x: 0, y: 0 });
		expect(layout.windowCenter).toEqual(center);
		expect(layout.scale).toBe(1);
	});

	it("background mode draws a bottom strip for the design size", () => {
		const layout = createLayout(design, "background");
		expect(layout.content).toEqual({
			x: 0,
			y: DESIGN_HEIGHT - BACKGROUND_STRIP_HEIGHT,
			width: DESIGN_WIDTH,
			height: BACKGROUND_STRIP_HEIGHT,
		});
		expect(layout.contentCenter).toEqual({
			x: center.x,
			y: DESIGN_HEIGHT - BACKGROUND_STRIP_HEIGHT / 2,
		});
		expect(layout.offset).toEqual({
			x: 0,
			y: DESIGN_HEIGHT - BACKGROUND_STRIP_HEIGHT / 2 - center.y,
		});
	});

	it("scales the strip from the design size for larger windows", () => {
		const screen = {
			width: DESIGN_WIDTH * (4 / 3),
			height: DESIGN_HEIGHT * (4 / 3),
		};
		const layout = createLayout(screen, "background");
		const scale = screen.width / DESIGN_WIDTH;
		expect(layout.scale).toBeCloseTo(scale);
		expect(layout.content.height).toBe(
			Math.round(BACKGROUND_STRIP_HEIGHT * scale),
		);
		expect(layout.content.y).toBe(screen.height - layout.content.height);
	});

	it("recomputes on resize without losing mode", () => {
		const layout = createLayout(design, "background");
		const resized = {
			width: DESIGN_WIDTH * (2 / 3),
			height: DESIGN_HEIGHT * (2 / 3),
		};
		syncScreen(layout, resized);
		expect(layout.mode).toBe("background");
		expect(layout.content.width).toBe(resized.width);
		expect(layout.content.height).toBe(
			Math.round(BACKGROUND_STRIP_HEIGHT * (resized.width / DESIGN_WIDTH)),
		);
		expect(layout.content.y).toBe(resized.height - layout.content.height);
	});

	it("toggles mode and converts world-screen points to window space", () => {
		const layout = createLayout(design, "active");
		expect(toWindow(layout, center)).toEqual(center);
		toggleWidgetMode(layout);
		expect(layout.mode).toBe("background");
		const at = toWindow(layout, center);
		expect(at).toEqual({
			x: center.x,
			y: center.y + (DESIGN_HEIGHT - BACKGROUND_STRIP_HEIGHT / 2 - center.y),
		});
		setWidgetMode(layout, "active");
		const point = { x: 1, y: 2 };
		expect(toWindow(layout, point)).toEqual(point);
	});
});
