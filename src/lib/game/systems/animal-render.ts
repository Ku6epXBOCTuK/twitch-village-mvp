import { ANIMAL_ANIMATION_SPEED } from "../animals.js";
import { spriteScaleOf } from "../geometry.js";
import type { RenderContext } from "../render-context.js";
import { createAnimatedSpriteLayer } from "./animated-sprites.js";

export const createAnimalRenderSystem = (
	ctx: RenderContext,
	rng: () => number = Math.random,
) =>
	createAnimatedSpriteLayer(ctx, rng, {
		entities: ctx.game.world.with("animal", "position", "scale", "walker"),
		texturesFor: (entity) => ctx.render.assets.animals[entity.animal],
		speedFor: () => ANIMAL_ANIMATION_SPEED,
		flip: -1,
		scaleFor: (entity) => spriteScaleOf(entity),
	});
