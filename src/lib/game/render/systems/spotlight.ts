import { AnimatedSprite, BitmapText, Texture } from "pixi.js";
import { VIEWER_LABEL_FONT_SIZE } from "../../sim/config.js";
import {
	SPOTLIGHT_LABEL_GAP,
	spotlightDisplayHeight,
} from "../../sim/spotlight.js";
import { findSpotlightTimeline } from "../../sim/timeline.js";
import { TIMELINES } from "../../sim/timelines.js";
import type { EffectTarget, ViewerEntity } from "../../sim/types.js";
import { ensureViewerLabelFont, viewerLabelStyle } from "../fonts.js";
import type { RenderContext } from "../render-context.js";
import type { System } from "./types.js";

interface SpotlightView {
	sprite: AnimatedSprite;
	label: BitmapText;
}

function isViewerTarget(target: EffectTarget): target is ViewerEntity {
	return Boolean((target as ViewerEntity).viewer);
}

export function createSpotlightSystem(ctx: RenderContext): System {
	ensureViewerLabelFont();
	let view: SpotlightView | undefined;

	function clear(): void {
		view?.sprite.destroy();
		view?.label.destroy();
		view = undefined;
		ctx.render.layers.spotlight.removeChildren();
	}

	function ensureView(): SpotlightView {
		if (view) return view;
		const sprite = new AnimatedSprite([Texture.EMPTY], false);
		sprite.anchor.set(0.5);
		const label = new BitmapText({
			text: "",
			style: viewerLabelStyle(),
		});
		label.anchor.set(0.5, 1);
		ctx.render.layers.spotlight.addChild(sprite);
		ctx.render.layers.spotlight.addChild(label);
		view = { sprite, label };
		return view;
	}

	const system = (): void => {
		const timeline = findSpotlightTimeline(ctx.game.world, (definitionId) =>
			Boolean(TIMELINES[definitionId].spotlight),
		);
		const target = timeline?.timeline.target;
		if (
			ctx.game.viewport.layout.mode !== "background" ||
			!target ||
			!isViewerTarget(target)
		) {
			clear();
			return;
		}
		const source = ctx.render.registry.sprites.get(target);
		if (!source || source.textures.length === 0) {
			clear();
			return;
		}

		const { layout } = ctx.game.viewport;
		const active = ensureView();
		const center = layout.windowCenter;
		const texture = source.texture;
		const baseHeight = texture.height || VIEWER_LABEL_FONT_SIZE;
		const scale = spotlightDisplayHeight(ctx.game.viewport) / baseHeight;
		const sourceScale = Math.abs(source.scale.y) || 1;
		const direction = source.scale.x < 0 ? -1 : 1;

		active.sprite.textures = source.textures;
		active.sprite.currentFrame = source.currentFrame;
		active.sprite.scale.set(direction * scale, scale);
		active.sprite.position.set(center.x, center.y);

		active.label.text = target.viewer.user;
		active.label.scale.set(scale / sourceScale);
		active.label.position.set(
			center.x,
			center.y - (scale * baseHeight) / 2 - SPOTLIGHT_LABEL_GAP * layout.scale,
		);
	};

	system.dispose = clear;
	return system;
}
