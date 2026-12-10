import { ANIMAL_ANIMATION_SPEED } from "../../sim/animals.js";
import { spriteScaleOf } from "../../sim/geometry.js";
import type { RenderContext } from "../render-context.js";
import { createAnimatedSpriteLayer } from "./animated-sprites.js";

const ANIMAL_PLAYBACK = {
	kind: "loop",
	fps: ANIMAL_ANIMATION_SPEED * 60,
} as const;

export const createAnimalRenderSystem = (
	ctx: RenderContext,
	rng: () => number = Math.random,
) =>
	createAnimatedSpriteLayer(ctx, rng, {
		entities: ctx.game.world.with("animal", "position", "scale", "walker"),
		clipFor: (entity) => ({
			textures: ctx.render.assets.animals[entity.animal],
			playback: ANIMAL_PLAYBACK,
		}),
		flip: -1,
		scaleFor: (entity) => spriteScaleOf(entity),
	});
