import type { Query, With } from "miniplex";
import { AnimatedSprite, type Text, type Texture } from "pixi.js";
import type { RenderContext } from "../render-context.js";
import type { Entity } from "../types.js";
import {
	type AnimationState,
	advanceAnimation,
	createAnimationState,
} from "./animation-state.js";
import type { System } from "./types.js";

const LABEL_GAP = 4;

type AnimatedEntity = With<Entity, "position">;

export interface AnimatedSpritesOptions<E extends AnimatedEntity> {
	entities: Query<E>;
	texturesFor(entity: E): Texture[];
	speedFor(textures: Texture[]): number;
	flip: 1 | -1;
	labelFor?(entity: E): Text | undefined;
}

export function createAnimatedSpriteLayer<E extends AnimatedEntity>(
	ctx: RenderContext,
	rng: () => number,
	options: AnimatedSpritesOptions<E>,
): System {
	const { entities, texturesFor, speedFor, flip, labelFor } = options;
	const appliedDirection = new Map<E, 1 | -1>();
	const appliedClip = new Map<E, Texture[]>();
	const animations = new Map<E, AnimationState>();

	const unsubscribeAdded = entities.onEntityAdded.subscribe((entity) => {
		const direction = entity.walker?.direction ?? 1;
		const textures = texturesFor(entity);
		const sprite = new AnimatedSprite(textures, false);
		sprite.anchor.set(0.5);
		sprite.scale.set(
			flip * direction * ctx.settings.viewerScale,
			ctx.settings.viewerScale,
		);
		const animation = createAnimationState(rng, textures.length);
		sprite.currentFrame = Math.floor(animation.phase) % textures.length;
		animations.set(entity, animation);
		entity.sprite = sprite;
		appliedDirection.set(entity, direction);
		appliedClip.set(entity, textures);

		const label = labelFor?.(entity);
		if (label) entity.view = label;

		ctx.worldLayer.addChild(sprite);
		if (label) ctx.worldLayer.addChild(label);
	});

	const unsubscribeRemoved = entities.onEntityRemoved.subscribe((entity) => {
		entity.sprite?.destroy();
		entity.sprite = undefined;
		appliedDirection.delete(entity);
		appliedClip.delete(entity);
		animations.delete(entity);
		entity.view?.destroy();
		entity.view = undefined;
	});

	const system: System = (dt) => {
		for (const entity of entities) {
			const sprite = entity.sprite;
			const animation = animations.get(entity);
			if (!(sprite instanceof AnimatedSprite) || !animation) continue;

			const textures = texturesFor(entity);
			if (appliedClip.get(entity) !== textures) {
				sprite.textures = textures;
				appliedClip.set(entity, textures);
				animation.phase = 0;
			}

			advanceAnimation(sprite, animation, textures, speedFor(textures), dt);

			const direction = entity.walker?.direction ?? 1;
			if (appliedDirection.get(entity) !== direction) {
				sprite.scale.x = flip * direction * ctx.settings.viewerScale;
				appliedDirection.set(entity, direction);
			}

			sprite.x = entity.position.x;
			sprite.y = entity.position.y;

			const label = entity.view;
			if (label) {
				label.x = entity.position.x;
				label.y = entity.position.y - sprite.height / 2 - LABEL_GAP;
			}
		}
	};

	system.dispose = () => {
		unsubscribeAdded();
		unsubscribeRemoved();
		appliedDirection.clear();
		appliedClip.clear();
		animations.clear();
		for (const entity of entities) {
			entity.sprite?.destroy();
			entity.sprite = undefined;
			entity.view?.destroy();
			entity.view = undefined;
		}
	};

	return system;
}
