import { logger } from "#lib/logger.js";
import {
	cameraPanTo,
	cameraReset,
	cameraZoomTo,
	findCamera,
} from "../camera.js";
import {
	CAMERA_DRIFT_PAN,
	CAMERA_DRIFT_ZOOM,
	CAMERA_DRIFT_ZOOM_TIME,
} from "../config.js";
import type { GameRuntime } from "../context.js";
import { findDirector } from "../interest/director.js";
import { findTimeline } from "../timeline.js";
import type { EffectTarget } from "../types.js";
import { mapScale } from "../viewport.js";
import type { SystemFactory } from "./types.js";

export const createCameraFollowSystem: SystemFactory<GameRuntime> = (ctx) => {
	let tracked: { target?: EffectTarget; generation: number } | undefined;

	return () => {
		if (findTimeline(ctx.world)) {
			tracked = undefined;
			return;
		}
		const camera = findCamera(ctx.world);
		if (!camera) return;

		const director = findDirector(ctx.world);
		const generation = director?.director.generation ?? -1;
		const target = director?.director.focusEntity;
		const followed =
			target && ctx.world.entities.includes(target) ? target : undefined;
		if (
			tracked &&
			tracked.generation === generation &&
			tracked.target === followed
		) {
			return;
		}

		if (!followed) {
			cameraReset(camera.camera, ctx.viewport.screen);
			tracked = { target: undefined, generation };
			return;
		}

		tracked = { target: followed, generation };
		logger.debug("[camera-follow] drift", {
			generation,
			x: followed.position.x,
			y: followed.position.y,
		});
		cameraPanTo(camera.camera, followed, CAMERA_DRIFT_PAN);
		cameraZoomTo(
			camera.camera,
			mapScale(ctx.viewport.screen) * CAMERA_DRIFT_ZOOM,
			CAMERA_DRIFT_ZOOM_TIME,
		);
	};
};
