import { cameraDriftEffect, focusViewerEffect } from "../effects/catalog.js";
import { findDirector } from "../interest/director.js";
import type { RenderSystemFactory } from "./types.js";

export const createCameraFocusSystem: RenderSystemFactory = (ctx) => {
	let seen = -1;
	let blocked = false;

	return () => {
		if (ctx.effects.isPlaying(focusViewerEffect)) {
			blocked = true;
			return;
		}

		const director = findDirector(ctx.world);
		if (!director) return;
		const state = director.director;
		if (!blocked && state.generation === seen) return;
		seen = state.generation;
		blocked = false;

		const target = state.focusEntity;
		if (!target || !ctx.world.entities.includes(target)) {
			if (ctx.effects.isPlaying(cameraDriftEffect)) {
				ctx.effects.stop(cameraDriftEffect);
			}
			return;
		}
		ctx.effects.retarget(cameraDriftEffect, target);
	};
};
