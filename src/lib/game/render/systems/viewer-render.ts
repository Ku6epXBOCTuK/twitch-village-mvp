import { BitmapText } from "pixi.js";
import type { PlayerView } from "#lib/assets/sheets.js";
import { VIEWER_HEIGHT } from "../../sim/config.js";
import { spriteScaleOf } from "../../sim/geometry.js";
import {
	PLAYER_ACTION_ANIMATION_SPEED,
	PLAYER_ANIMATION_SPEED,
} from "../../sim/player.js";
import { ensureViewerLabelFont, viewerLabelStyle } from "../fonts.js";
import type { RenderContext } from "../render-context.js";
import { createAnimatedSpriteLayer } from "./animated-sprites.js";

const viewFor = (): PlayerView => "side";

export const createViewerRenderSystem = (
	ctx: RenderContext,
	rng: () => number = Math.random,
) => {
	ensureViewerLabelFont();

	const walkTextures = new Set(
		Object.values(ctx.render.assets.player).map((view) => view.walk),
	);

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
				style: viewerLabelStyle(),
			}),
		labelOffset: () => VIEWER_HEIGHT / 2,
	});
};
