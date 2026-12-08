import { cameraStep, findCamera } from "../camera.js";
import type { GameRuntime } from "../context.js";
import type { SystemFactory } from "./types.js";

export const createCameraMotionSystem: SystemFactory<GameRuntime> = (ctx) => {
	return (dt) => {
		const camera = findCamera(ctx.world);
		if (camera) cameraStep(camera.camera, dt, ctx.viewport.layout.content);
	};
};
