import { describe, expect, it } from "vitest";
import { BACKGROUND_STRIP_HEIGHT } from "./config.js";
import {
	createLayout,
	setWidgetMode,
	syncScreen,
	toggleWidgetMode,
	toWindow,
} from "./layout.js";

describe("widget layout", () => {
	it("active mode fills the whole window", () => {
		const layout = createLayout({ width: 1920, height: 1080 }, "active");
		expect(layout.content).toEqual({ x: 0, y: 0, width: 1920, height: 1080 });
		expect(layout.offset).toEqual({ x: 0, y: 0 });
		expect(layout.windowCenter).toEqual({ x: 960, y: 540 });
		expect(layout.scale).toBe(1);
	});

	it("background mode draws a bottom strip for 1920x1080", () => {
		const layout = createLayout({ width: 1920, height: 1080 }, "background");
		expect(layout.content).toEqual({
			x: 0,
			y: 1080 - BACKGROUND_STRIP_HEIGHT,
			width: 1920,
			height: BACKGROUND_STRIP_HEIGHT,
		});
		expect(layout.contentCenter).toEqual({
			x: 960,
			y: 1080 - BACKGROUND_STRIP_HEIGHT / 2,
		});
		expect(layout.offset).toEqual({
			x: 0,
			y: 1080 - BACKGROUND_STRIP_HEIGHT / 2 - 540,
		});
	});

	it("scales the strip from the design size for larger windows", () => {
		const layout = createLayout({ width: 2560, height: 1440 }, "background");
		expect(layout.scale).toBeCloseTo(4 / 3);
		expect(layout.content.height).toBe(
			Math.round(BACKGROUND_STRIP_HEIGHT * (4 / 3)),
		);
		expect(layout.content.y).toBe(1440 - layout.content.height);
	});

	it("recomputes on resize without losing mode", () => {
		const layout = createLayout({ width: 1920, height: 1080 }, "background");
		syncScreen(layout, { width: 1280, height: 720 });
		expect(layout.mode).toBe("background");
		expect(layout.content.width).toBe(1280);
		expect(layout.content.height).toBe(
			Math.round(BACKGROUND_STRIP_HEIGHT * (1280 / 1920)),
		);
		expect(layout.content.y).toBe(720 - layout.content.height);
	});

	it("toggles mode and converts world-screen points to window space", () => {
		const layout = createLayout({ width: 1920, height: 1080 }, "active");
		expect(toWindow(layout, { x: 960, y: 540 })).toEqual({ x: 960, y: 540 });
		toggleWidgetMode(layout);
		expect(layout.mode).toBe("background");
		const at = toWindow(layout, { x: 960, y: 540 });
		expect(at).toEqual({
			x: 960,
			y: 540 + (1080 - BACKGROUND_STRIP_HEIGHT / 2 - 540),
		});
		setWidgetMode(layout, "active");
		expect(toWindow(layout, { x: 1, y: 2 })).toEqual({ x: 1, y: 2 });
	});
});
