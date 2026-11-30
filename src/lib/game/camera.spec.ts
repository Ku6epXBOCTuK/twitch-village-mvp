import { describe, expect, it } from "vitest";
import {
	cameraPanHome,
	cameraPanTo,
	cameraReset,
	cameraStep,
	cameraToScreen,
	cameraZoomTo,
	createCameraState,
} from "./camera.js";
import { MAP_HEIGHT_PX, MAP_WIDTH_PX } from "./config.js";
import { makeEntity } from "./testing.js";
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
		cameraStep(state, 0.5);

		expect(state.pan).toBeUndefined();
		expect(cameraToScreen(state, screen, target.position)).toEqual(
			screenCenter,
		);

		target.position = { x: 1200, y: 500 };
		cameraStep(state, 0.1);
		expect(state.center).toEqual(target.position);

		cameraZoomTo(state, 4, 0.5);
		cameraStep(state, 0.5);
		expect(state.zoom).toBe(4);
	});

	it("pans home and stops following", () => {
		const target = makeEntity({ position: { x: 1000, y: 500 } });
		const state = createCameraState(screen);
		cameraPanTo(state, target, 0.5);
		cameraStep(state, 0.5);

		cameraPanHome(state, 0.5);
		cameraStep(state, 0.5);

		expect(state.follow).toBeUndefined();
		expect(state.center).toEqual({
			x: MAP_WIDTH_PX / 2,
			y: MAP_HEIGHT_PX / 2,
		});
	});

	it("drops focus and tracking on reset", () => {
		const state = createCameraState(screen);
		state.focus = { target: makeEntity(), phase: 0, elapsed: 0 };
		state.tracked = { generation: 1 };

		cameraReset(state, screen);

		expect(state.focus).toBeUndefined();
		expect(state.tracked).toBeUndefined();
		expect(state.center).toEqual({
			x: MAP_WIDTH_PX / 2,
			y: MAP_HEIGHT_PX / 2,
		});
		expect(state.zoom).toBe(mapScale(screen));
	});
});
