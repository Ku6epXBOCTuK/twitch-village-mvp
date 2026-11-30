import type { RenderSystemFactory } from "./types.js";

export const createEffectRunnerSystem: RenderSystemFactory = (ctx) => {
	return (dt) => ctx.render.effects.update(dt);
};
