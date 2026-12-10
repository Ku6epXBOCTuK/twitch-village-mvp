import { describe, expect, it } from "vitest";
import { cameraStep, ensureCamera, findCamera } from "../camera.js";
import {
	EFFECT_PAN_DURATION,
	EFFECT_ZOOM_DURATION,
	FOCUS_SHADE_ALPHA,
	FOCUS_ZOOM,
	MAP_HEIGHT_PX,
	MAP_WIDTH_PX,
	STAR_IRIS_DURATION,
} from "../config.js";
import { makeEntity, makeGameRuntime } from "../testing.js";
import { segmentAt, shadeAt, TIMELINES, totalDuration } from "../timelines.js";
import { mapScale } from "../viewport.js";
import { createViewerCommandService } from "../viewer-commands.js";
import { createViewerStateController } from "../viewer-state.js";
import { createTimelineSystem } from "./timeline.js";

function viewer(userId: string, x: number) {
	return makeEntity({
		viewer: { userId, user: userId, login: userId, lastSeen: 0 },
		position: { x, y: 100 },
	});
}

describe("timeline system", () => {
	it("drives camera phases from one segment list", () => {
		const target = viewer("1", 500);
		target.position = { x: 500, y: MAP_HEIGHT_PX / 2 };
		const game = makeGameRuntime([target]);
		ensureCamera(game);
		const system = createTimelineSystem(game);
		const camera = findCamera(game.world)?.camera;
		expect(camera).toBeDefined();
		if (!camera) return;

		game.world.add({
			timeline: {
				definitionId: "focusViewer",
				target,
				elapsed: 0,
				segment: 0,
			},
		});
		system(0);
		cameraStep(camera, EFFECT_PAN_DURATION, game.viewport.screen);
		expect(camera.center).toEqual(target.position);

		system(EFFECT_PAN_DURATION + 0.01);
		cameraStep(camera, EFFECT_ZOOM_DURATION, game.viewport.screen);
		expect(camera.zoom).toBe(FOCUS_ZOOM);

		system(EFFECT_ZOOM_DURATION);
		cameraStep(camera, EFFECT_ZOOM_DURATION, game.viewport.screen);
		expect(camera.zoom).toBe(FOCUS_ZOOM);

		system(STAR_IRIS_DURATION);
		cameraStep(camera, EFFECT_ZOOM_DURATION, game.viewport.screen);
		expect(camera.zoom).toBe(mapScale(game.viewport.screen));

		system(EFFECT_ZOOM_DURATION);
		cameraStep(camera, EFFECT_PAN_DURATION, game.viewport.screen);
		expect(camera.center).toEqual({
			x: MAP_WIDTH_PX / 2,
			y: MAP_HEIGHT_PX / 2,
		});

		system(EFFECT_PAN_DURATION);
		expect([...game.world.with("timeline")]).toHaveLength(0);
	});

	it("resets the camera when the focused target leaves the world", () => {
		const target = viewer("1", 500);
		const game = makeGameRuntime([target]);
		ensureCamera(game);
		const camera = findCamera(game.world)?.camera;
		if (!camera) throw new Error("camera is missing; add a camera entity");
		const system = createTimelineSystem(game);

		game.world.add({
			timeline: {
				definitionId: "focusViewer",
				target,
				elapsed: 0,
				segment: 0,
			},
		});
		system(0);
		game.world.remove(target);
		system(0.1);

		expect([...game.world.with("timeline")]).toHaveLength(0);
		expect(camera.pan).toBeUndefined();
		expect(camera.center).toEqual({
			x: MAP_WIDTH_PX / 2,
			y: MAP_HEIGHT_PX / 2,
		});
	});

	it("keeps only the latest timeline when a command is replayed", () => {
		const first = viewer("1", 100);
		const second = viewer("2", 300);
		const game = makeGameRuntime([first, second]);
		const commands = createViewerCommandService(
			game,
			createViewerStateController(),
		);

		commands.playTimeline("focusViewer", "1");
		commands.playTimeline("focusViewer", "2");

		const requests = [...game.world.with("timeline")];
		expect(requests).toHaveLength(1);
		expect(requests[0].timeline.target).toBe(second);
	});

	it("derives the shade from segment values instead of stored durations", () => {
		const definition = TIMELINES.focusViewer;
		const fade = segmentAt(
			definition,
			EFFECT_PAN_DURATION + EFFECT_ZOOM_DURATION / 2,
		);
		expect(fade.index).toBe(1);
		expect(shadeAt(definition, fade.index, fade.progress)).toBeGreaterThan(0);
		expect(shadeAt(definition, fade.index, fade.progress)).toBeLessThan(
			FOCUS_SHADE_ALPHA,
		);

		const hold = segmentAt(
			definition,
			EFFECT_PAN_DURATION + EFFECT_ZOOM_DURATION + STAR_IRIS_DURATION / 2,
		);
		expect(shadeAt(definition, hold.index, hold.progress)).toBe(
			FOCUS_SHADE_ALPHA,
		);
		expect(totalDuration(definition)).toBeGreaterThan(0);
	});
});
