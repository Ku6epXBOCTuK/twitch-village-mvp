import { describe, expect, it } from "vitest";
import { makeEntity } from "../testing.js";
import {
	applyCameraCommands,
	cameraPanHome,
	cameraPanTo,
	cameraReset,
	cameraStep,
	cameraToScreen,
	cameraZoomTo,
	clampCamera,
	createCameraState,
} from "./camera.js";
import { FOCUS_ZOOM, MAP_HEIGHT_PX, MAP_WIDTH_PX } from "./config.js";
import type { Size } from "./types.js";
import { mapScale } from "./viewport.js";

const screen: Size = { width: 800, height: 600 };
const screenCenter = { x: screen.width / 2, y: screen.height / 2 };

describe("camera", () => {
	it("starts centered on the map home", () => {
		const state = createCameraState(screen);
		expect(state.center).toEqual({
			x: MAP_WIDTH_PX / 2,
			y: MAP_HEIGHT_PX / 2,
		});
		expect(state.zoom).toBe(mapScale(screen));
		expect(cameraToScreen(state, screen, state.center)).toEqual(screenCenter);
	});

	it("pans onto a target, follows it and zooms around it", () => {
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const state = createCameraState(screen);
		cameraPanTo(state, target, 0.5);
		cameraStep(state, 0.5, screen);

		expect(state.pan).toBeUndefined();
		expect(cameraToScreen(state, screen, target.position)).toEqual(
			screenCenter,
		);

		target.position = { x: 1200, y: 500 };
		cameraStep(state, 0.1, screen);
		expect(state.center).toEqual(target.position);

		cameraZoomTo(state, 4, 0.5);
		cameraStep(state, 0.5, screen);
		expect(state.zoom).toBe(4);
	});

	it("pans home and stops following", () => {
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const state = createCameraState(screen);
		cameraPanTo(state, target, 0.5);
		cameraStep(state, 0.5, screen);

		cameraPanHome(state, 0.5);
		cameraStep(state, 0.5, screen);

		expect(state.follow).toBeUndefined();
		expect(state.center).toEqual({
			x: MAP_WIDTH_PX / 2,
			y: MAP_HEIGHT_PX / 2,
		});
	});

	it("drops pan, zoom and follow on reset", () => {
		const state = createCameraState(screen);
		cameraPanTo(state, makeEntity(), 0.5);
		cameraZoomTo(state, 4, 0.5);

		cameraReset(state, screen);

		expect(state.pan).toBeUndefined();
		expect(state.zoomTween).toBeUndefined();
		expect(state.follow).toBeUndefined();
		expect(state.center).toEqual({
			x: MAP_WIDTH_PX / 2,
			y: MAP_HEIGHT_PX / 2,
		});
		expect(state.zoom).toBe(mapScale(screen));
	});

	it("maps timeline camera commands to camera moves", () => {
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const state = createCameraState(screen);

		applyCameraCommands(
			state,
			[{ op: "pan", to: "target" }],
			target,
			0.5,
			screen,
		);
		expect(state.pan?.target).toBe(target);
		expect(state.pan?.duration).toBe(0.5);

		applyCameraCommands(
			state,
			[{ op: "zoom", to: "focus" }],
			target,
			0.5,
			screen,
		);
		expect(state.zoomTween?.to).toBe(FOCUS_ZOOM);

		applyCameraCommands(
			state,
			[{ op: "zoom", to: "map" }],
			target,
			0.5,
			screen,
		);
		expect(state.zoomTween?.to).toBe(mapScale(screen));

		applyCameraCommands(
			state,
			[{ op: "pan", to: "home" }],
			target,
			0.5,
			screen,
		);
		expect(state.pan?.target).toBe("home");
	});

	it("clamps the center to keep the viewport inside the map", () => {
		const viewport = { width: 800, height: 600 };
		const state = createCameraState(viewport);
		state.zoom = 4;
		state.center = { x: 10, y: 20 };

		clampCamera(state, viewport);

		expect(state.center.x).toBe(viewport.width / 2 / state.zoom);
		expect(state.center.y).toBe(viewport.height / 2 / state.zoom);
	});

	it("clamps to map center when viewport exceeds the map", () => {
		const viewport = { width: MAP_WIDTH_PX * 4, height: MAP_HEIGHT_PX * 4 };
		const state = createCameraState({ width: 800, height: 600 });
		state.zoom = 1;
		state.center = { x: 0, y: 0 };

		clampCamera(state, viewport);

		expect(state.center).toEqual({
			x: MAP_WIDTH_PX / 2,
			y: MAP_HEIGHT_PX / 2,
		});
	});

	it("clamps during cameraStep after pan and zoom updates", () => {
		const viewport = { width: 800, height: 600 };
		const target = makeEntity({ position: { x: 10, y: 20 } });
		const state = createCameraState(viewport);
		cameraPanTo(state, target, 1);
		cameraZoomTo(state, 4, 1);

		cameraStep(state, 1, viewport);

		expect(state.center.x).toBeGreaterThanOrEqual(
			viewport.width / 2 / state.zoom,
		);
		expect(state.center.y).toBeGreaterThanOrEqual(
			viewport.height / 2 / state.zoom,
		);
		expect(state.center.x).toBeLessThanOrEqual(
			MAP_WIDTH_PX - viewport.width / 2 / state.zoom,
		);
		expect(state.center.y).toBeLessThanOrEqual(
			MAP_HEIGHT_PX - viewport.height / 2 / state.zoom,
		);
	});
});
