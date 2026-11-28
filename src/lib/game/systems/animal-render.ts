import { ANIMAL_ANIMATION_SPEED } from "../animals.js";
import type { RenderContext } from "../render-context.js";
import { createAnimatedSpriteLayer } from "./animated-sprites.js";

export const createAnimalRenderSystem = (
	ctx: RenderContext,
	rng: () => number = Math.random,
) =>
	createAnimatedSpriteLayer(ctx, rng, {
		entities: ctx.world.with("animal", "position"),
		texturesFor: (entity) => ctx.assets.animals[entity.animal],
		speedFor: () => ANIMAL_ANIMATION_SPEED,
		flip: -1,
	});
