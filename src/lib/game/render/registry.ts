import type { AnimatedSprite, BitmapText } from "pixi.js";
import type { Entity } from "../sim/types.js";

export interface RenderRegistry {
	sprites: WeakMap<Entity, AnimatedSprite>;
	labels: WeakMap<Entity, BitmapText>;
}

export function createRenderRegistry(): RenderRegistry {
	return { sprites: new WeakMap(), labels: new WeakMap() };
}
