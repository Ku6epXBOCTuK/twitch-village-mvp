import { describe, expect, it, vi } from "vitest";
import {
	BACKGROUND_STRIP_HEIGHT,
	DESIGN_HEIGHT,
	DESIGN_WIDTH,
} from "./config.js";
import { deriveLayout, toWindow } from "./layout.js";
import { createViewportController } from "../runtime/viewport-controller.js";

const design = { width: DESIGN_WIDTH, height: DESIGN_HEIGHT };
const center = { x: DESIGN_WIDTH / 2, y: DESIGN_HEIGHT / 2 };

describe("deriveLayout", () => {
	it("active mode fills the whole window", () => {
		const layout = deriveLayout(design, "active");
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
		const layout = deriveLayout(design, "background");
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
		const layout = deriveLayout(screen, "background");
		const scale = screen.width / DESIGN_WIDTH;
		expect(layout.scale).toBeCloseTo(scale);
		expect(layout.content.height).toBe(
			Math.round(BACKGROUND_STRIP_HEIGHT * scale),
		);
		expect(layout.content.y).toBe(screen.height - layout.content.height);
	});

	it("converts world-screen points to window space", () => {
		const active = deriveLayout(design, "active");
		expect(toWindow(active, center)).toEqual(center);
		const background = deriveLayout(design, "background");
		expect(toWindow(background, center)).toEqual({
			x: center.x,
			y: center.y + (DESIGN_HEIGHT - BACKGROUND_STRIP_HEIGHT / 2 - center.y),
		});
	});
});

describe("ViewportController", () => {
	it("syncs screen without losing mode and notifies subscribers", () => {
		const controller = createViewportController(design, "background");
		const listener = vi.fn();
		controller.subscribe(listener);

		const resized = {
			width: DESIGN_WIDTH * (2 / 3),
			height: DESIGN_HEIGHT * (2 / 3),
		};
		controller.syncScreen(resized);

		expect(listener).toHaveBeenCalledTimes(1);
		expect(controller.view.screen).toEqual(resized);
		expect(controller.view.layout.mode).toBe("background");
		expect(controller.view.layout.content.width).toBe(resized.width);
		expect(controller.view.layout.content.height).toBe(
			Math.round(BACKGROUND_STRIP_HEIGHT * (resized.width / DESIGN_WIDTH)),
		);
		expect(controller.view.layout.content.y).toBe(
			resized.height - controller.view.layout.content.height,
		);
	});

	it("toggles and sets mode through the controller API", () => {
		const controller = createViewportController(design, "active");
		expect(controller.view.layout.mode).toBe("active");

		controller.toggleMode();
		expect(controller.view.layout.mode).toBe("background");

		controller.setMode("active");
		expect(controller.view.layout.mode).toBe("active");
	});

	it("keeps the view current after unsubscribe", () => {
		const controller = createViewportController(design, "active");
		const listener = vi.fn();
		const unsubscribe = controller.subscribe(listener);

		controller.syncScreen({
			width: design.width - 10,
			height: design.height - 10,
		});
		expect(listener).toHaveBeenCalledTimes(1);

		unsubscribe();
		controller.setMode("background");
		expect(controller.view.layout.mode).toBe("background");
	});
});
