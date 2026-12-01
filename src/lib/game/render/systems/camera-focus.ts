import { logger } from "#lib/logger.js";
import {
	cameraPanHome,
	cameraPanTo,
	cameraReset,
	cameraStop,
	cameraZoomTo,
} from "../../sim/camera.js";
import {
	CAMERA_DRIFT_PAN,
	CAMERA_DRIFT_ZOOM,
	CAMERA_DRIFT_ZOOM_TIME,
	FOCUS_PHASES,
	FOCUS_ZOOM,
} from "../../sim/config.js";
import { findDirector } from "../../sim/interest/director.js";
import type { RenderContext } from "../render-context.js";
import type { EffectTarget } from "../../sim/types.js";
import { mapScale } from "../../sim/viewport.js";
import type { SystemFactory } from "./types.js";

function enterFocusPhase(
	ctx: RenderContext,
	phase: number,
	target: EffectTarget,
): void {
	const state = ctx.render.camera.camera;
	switch (phase) {
		case 0:
			cameraPanTo(state, target, FOCUS_PHASES[0]);
			break;
		case 1:
			cameraZoomTo(state, FOCUS_ZOOM, FOCUS_PHASES[1]);
			break;
		case 3:
			cameraZoomTo(state, mapScale(ctx.game.viewport.screen), FOCUS_PHASES[3]);
			break;
		case 4:
			cameraPanHome(state, FOCUS_PHASES[4]);
			break;
	}
}

export const createCameraFocusSystem: SystemFactory<RenderContext> = (ctx) => {
	return (dt) => {
		const state = ctx.render.camera.camera;
		const requests = [...ctx.game.world.with("focusRequest")];
		for (const request of requests) ctx.game.world.remove(request);

		const request = requests.at(-1);
		if (request) {
			logger.debug("[camera-focus] request", {
				x: request.focusRequest.target.position.x,
				y: request.focusRequest.target.position.y,
			});
			cameraStop(state);
			state.focus = {
				target: request.focusRequest.target,
				phase: 0,
				elapsed: 0,
			};
			state.tracked = undefined;
			enterFocusPhase(ctx, 0, request.focusRequest.target);
		}

		if (state.focus) {
			if (!ctx.game.world.entities.includes(state.focus.target)) {
				cameraReset(state, ctx.game.viewport.screen);
			} else {
				const focus = state.focus;
				focus.elapsed += dt;
				while (focus.elapsed >= FOCUS_PHASES[focus.phase]) {
					focus.elapsed -= FOCUS_PHASES[focus.phase];
					focus.phase++;
					if (focus.phase >= FOCUS_PHASES.length) {
						state.focus = undefined;
						state.tracked = undefined;
						break;
					}
					enterFocusPhase(ctx, focus.phase, focus.target);
				}
			}
			return;
		}

		const director = findDirector(ctx.game.world);
		const generation = director?.director.generation ?? -1;
		const target = director?.director.focusEntity;
		const followed =
			target && ctx.game.world.entities.includes(target) ? target : undefined;
		if (
			state.tracked &&
			state.tracked.generation === generation &&
			state.tracked.target === followed
		) {
			return;
		}

		if (!followed) {
			cameraReset(state, ctx.game.viewport.screen);
			state.tracked = { target: undefined, generation };
			return;
		}

		state.tracked = { target: followed, generation };
		logger.debug("[camera-focus] drift", {
			generation,
			x: followed.position.x,
			y: followed.position.y,
		});
		cameraPanTo(state, followed, CAMERA_DRIFT_PAN);
		cameraZoomTo(
			state,
			mapScale(ctx.game.viewport.screen) * CAMERA_DRIFT_ZOOM,
			CAMERA_DRIFT_ZOOM_TIME,
		);
	};
};
