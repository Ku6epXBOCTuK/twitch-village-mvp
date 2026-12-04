import { BitmapFont, BitmapText } from "pixi.js";
import { VIEWER_HEIGHT, VIEWER_LABEL_FONT_SIZE } from "../../sim/config.js";
import { spriteScaleOf } from "../../sim/geometry.js";
import {
	PLAYER_ACTION_ANIMATION_SPEED,
	PLAYER_ANIMATION_SPEED,
} from "../../sim/player.js";
import type { PlayerView } from "#lib/assets/sheets.js";
import type { RenderContext } from "../render-context.js";
import { createAnimatedSpriteLayer } from "./animated-sprites.js";

export const VIEWER_LABEL_FONT = "viewer-label";

const viewFor = (): PlayerView => "side";

export const createViewerRenderSystem = (
	ctx: RenderContext,
	rng: () => number = Math.random,
) => {
	const walkTextures = new Set(
		Object.values(ctx.render.assets.player).map((view) => view.walk),
	);

	BitmapFont.install({
		name: VIEWER_LABEL_FONT,
		style: {
			fontFamily: "sans-serif",
			fontSize: VIEWER_LABEL_FONT_SIZE,
			fill: "#ffffff",
		},
		chars: [["\u0020", "\u007e"], ["\u0400", "\u04ff"], " "],
	});

	return createAnimatedSpriteLayer(ctx, rng, {
		entities: ctx.game.world.with("viewer", "position", "scale", "walker"),
		texturesFor: (entity) => {
			const view = ctx.render.assets.player[viewFor()];
			const action =
				entity.worker?.state === "working" ? entity.worker.action : undefined;
			if (!action) return view.walk;
			return action === "idle" ? view.idle : view.actions[action];
		},
		speedFor: (textures) =>
			walkTextures.has(textures)
				? PLAYER_ANIMATION_SPEED
				: PLAYER_ACTION_ANIMATION_SPEED,
		flip: 1,
		scaleFor: (entity) => spriteScaleOf(entity),
		labelFor: (entity) =>
			new BitmapText({
				text: entity.viewer.user,
				style: {
					fontFamily: VIEWER_LABEL_FONT,
					fontSize: VIEWER_LABEL_FONT_SIZE,
					fill: "#ffffff",
				},
			}),
		labelOffset: () => VIEWER_HEIGHT / 2,
	});
};
