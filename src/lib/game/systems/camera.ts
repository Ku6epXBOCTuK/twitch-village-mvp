import { logger } from "#lib/logger.js";
import { cameraStep } from "../camera.js";
import type { EffectContext } from "../render-context.js";
import type { SystemFactory } from "./types.js";

const LOG_INTERVAL = 1;

export const createCameraSystem: SystemFactory<EffectContext> = (ctx) => {
	let logTimer = 0;

	return (dt) => {
		const state = ctx.camera.camera;
		cameraStep(state, dt, ctx.layout.content);
		ctx.worldLayer.scale.set(state.zoom);
		ctx.worldLayer.x = Math.round(
			ctx.screen.width / 2 - state.center.x * state.zoom,
		);
		ctx.worldLayer.y = Math.round(
			ctx.screen.height / 2 - state.center.y * state.zoom,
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
