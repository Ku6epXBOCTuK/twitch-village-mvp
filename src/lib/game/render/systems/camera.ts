import { logger } from "#lib/logger.js";
import { cameraStep } from "../../sim/camera.js";
import type { RenderContext } from "../render-context.js";
import type { SystemFactory } from "./types.js";

const LOG_INTERVAL = 1;

export const createCameraSystem: SystemFactory<RenderContext> = (ctx) => {
	let logTimer = 0;

	return (dt) => {
		const state = ctx.render.camera.camera;
		cameraStep(state, dt, ctx.game.viewport.layout.content);
		ctx.render.layers.world.scale.set(state.zoom);
		ctx.render.layers.world.x = Math.round(
			ctx.game.viewport.screen.width / 2 - state.center.x * state.zoom,
		);
		ctx.render.layers.world.y = Math.round(
			ctx.game.viewport.screen.height / 2 - state.center.y * state.zoom,
		);

		logTimer += dt;
		if (logTimer >= LOG_INTERVAL) {
			logTimer -= LOG_INTERVAL;
			logger.debug("[camera] state", {
				x: Math.round(state.center.x),
				y: Math.round(state.center.y),
				zoom: Number(state.zoom.toFixed(2)),
				pan: state.pan
					? {
							elapsed: Number(state.pan.elapsed.toFixed(2)),
							duration: state.pan.duration,
						}
					: undefined,
				following: Boolean(state.follow),
				focusPhase: state.focus?.phase,
			});
		}
	};
};
