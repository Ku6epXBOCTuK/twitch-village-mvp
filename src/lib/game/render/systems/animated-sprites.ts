import type { Query, With } from "miniplex";
import { AnimatedSprite, type BitmapText, type Texture } from "pixi.js";
import type { WorkClipPlayback } from "#lib/domain/work.js";
import type { Entity } from "../../sim/types.js";
import type { RenderContext } from "../render-context.js";
import { frameAt } from "./animation-state.js";
import type { System } from "./types.js";

export const LABEL_GAP = 4;

type AnimatedEntity = With<Entity, "position" | "scale" | "walker">;

export interface SpriteClip {
	textures: Texture[];
	playback: WorkClipPlayback;
}

export interface AnimatedSpritesOptions<E extends AnimatedEntity> {
	entities: Query<E>;
	clipFor(entity: E): SpriteClip;
	elapsedFor?(entity: E): number | undefined;
	flip: 1 | -1;
	scaleFor(entity: E): number;
	labelFor?(entity: E): BitmapText | undefined;
	labelOffset?(entity: E): number;
}

export function createAnimatedSpriteLayer<E extends AnimatedEntity>(
	ctx: RenderContext,
	rng: () => number,
	options: AnimatedSpritesOptions<E>,
): System {
	const {
		entities,
		clipFor,
		elapsedFor,
		flip,
		scaleFor,
		labelFor,
		labelOffset,
	} = options;
	const { sprites, labels } = ctx.render.registry;
	const appliedDirection = new Map<E, 1 | -1>();
	const appliedClip = new Map<E, Texture[]>();
	const elapsedTimes = new Map<E, number>();

	const unsubscribeAdded = entities.onEntityAdded.subscribe((entity) => {
		const direction = entity.walker.direction;
		const { textures, playback } = clipFor(entity);
		const sprite = new AnimatedSprite(textures, false);
		sprite.anchor.set(0.5);
		const scale = scaleFor(entity);
		sprite.scale.set(flip * direction * scale, scale);
		const elapsed = rng();
		sprite.currentFrame = frameAt(playback, elapsed, textures.length);
		elapsedTimes.set(entity, elapsed);
		sprites.set(entity, sprite);
		appliedDirection.set(entity, direction);
		appliedClip.set(entity, textures);

		const label = labelFor?.(entity);
		if (label) {
			label.anchor.set(0.5, 1);
			labels.set(entity, label);
		}

		ctx.render.layers.world.addChild(sprite);
		if (label) ctx.render.layers.world.addChild(label);
	});

	const unsubscribeRemoved = entities.onEntityRemoved.subscribe((entity) => {
		sprites.get(entity)?.destroy();
		sprites.delete(entity);
		appliedDirection.delete(entity);
		appliedClip.delete(entity);
		elapsedTimes.delete(entity);
		labels.get(entity)?.destroy();
		labels.delete(entity);
	});

	const system: System = (dt) => {
		for (const entity of entities) {
			const sprite = sprites.get(entity);
			if (!sprite) continue;

			const { textures, playback } = clipFor(entity);
			const clipChanged = appliedClip.get(entity) !== textures;
			if (clipChanged) {
				sprite.textures = textures;
				appliedClip.set(entity, textures);
			}

			let elapsed = elapsedFor?.(entity);
			if (elapsed === undefined) {
				elapsed = clipChanged ? 0 : (elapsedTimes.get(entity) ?? 0) + dt;
				elapsedTimes.set(entity, elapsed);
			}
			sprite.currentFrame = frameAt(playback, elapsed, textures.length);

			const direction = entity.walker.direction;
			if (appliedDirection.get(entity) !== direction) {
				sprite.scale.x = flip * direction * scaleFor(entity);
				appliedDirection.set(entity, direction);
			}

			sprite.x = entity.position.x;
			sprite.y = entity.position.y;

			const label = labels.get(entity);
			if (label) {
				label.x = entity.position.x;
				label.y =
					entity.position.y -
					(labelOffset?.(entity) ?? sprite.height / 2) -
					LABEL_GAP;
			}
		}
	};

	system.dispose = () => {
		unsubscribeAdded();
		unsubscribeRemoved();
		appliedDirection.clear();
		appliedClip.clear();
		elapsedTimes.clear();
		for (const entity of entities) {
			sprites.get(entity)?.destroy();
			sprites.delete(entity);
			labels.get(entity)?.destroy();
			labels.delete(entity);
		}
	};

	return system;
}
