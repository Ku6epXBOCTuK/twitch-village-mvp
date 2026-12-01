import type { AnimatedSprite, Texture } from "pixi.js";

export const ANIMATION_SPEED_VARIATION = 0.1;

const TICKS_PER_SECOND = 60;

export interface AnimationState {
	phase: number;
	speedScale: number;
}

export function createAnimationState(
	rng: () => number,
	frameCount: number,
): AnimationState {
	return {
		phase: rng() * frameCount,
		speedScale: 1 + (rng() * 2 - 1) * ANIMATION_SPEED_VARIATION,
	};
}

export function advanceAnimation(
	sprite: AnimatedSprite,
	state: AnimationState,
	textures: Texture[],
	baseSpeed: number,
	dt: number,
): void {
	state.phase =
		(state.phase + dt * baseSpeed * TICKS_PER_SECOND * state.speedScale) %
		textures.length;
	sprite.currentFrame = Math.floor(state.phase) % textures.length;
}
