import { cameraStep } from "../camera.js";
import type { EffectContext } from "../render-context.js";
import type { SystemFactory } from "./types.js";

export const createCameraSystem: SystemFactory<EffectContext> = (ctx) => {
	return (dt) => {
		const state = ctx.camera.camera;
		cameraStep(state, dt);
		ctx.worldLayer.scale.set(state.zoom);
		ctx.worldLayer.x = Math.round(
			ctx.screen.width / 2 - state.center.x * state.zoom,
		);
		ctx.worldLayer.y = Math.round(
			ctx.screen.height / 2 - state.center.y * state.zoom,
		);
	};
};
