import { BitmapText } from "pixi.js";
import type { PlayerView } from "#lib/assets/sheets.js";
import { WORK_ACTIONS, WORK_CLIP_FPS } from "#lib/domain/work.js";
import { VIEWER_HEIGHT } from "../../sim/config.js";
import { spriteScaleOf } from "../../sim/geometry.js";
import { PLAYER_ANIMATION_SPEED } from "../../sim/player.js";
import { activePhaseOf } from "../../sim/work/active-phase.js";
import { ensureViewerLabelFont, viewerLabelStyle } from "../fonts.js";
import type { RenderContext } from "../render-context.js";
import { createAnimatedSpriteLayer } from "./animated-sprites.js";

const viewFor = (): PlayerView => "side";

const WALK_PLAYBACK = {
	kind: "loop",
	fps: PLAYER_ANIMATION_SPEED * 60,
} as const;

const IDLE_PLAYBACK = { kind: "loop", fps: WORK_CLIP_FPS } as const;

export const createViewerRenderSystem = (
	ctx: RenderContext,
	rng: () => number = Math.random,
) => {
	ensureViewerLabelFont();

	return createAnimatedSpriteLayer(ctx, rng, {
		entities: ctx.game.world.with("viewer", "position", "scale", "walker"),
		clipFor: (entity) => {
			const view = ctx.render.assets.player[viewFor()];
			const action =
				entity.worker?.state === "working" ? entity.worker.action : undefined;
			if (!action) {
				return { textures: view.walk, playback: WALK_PLAYBACK };
			}
			if (action === "idle") {
				return { textures: view.idle, playback: IDLE_PLAYBACK };
			}
			const { kind, fps } = WORK_ACTIONS[action].clip;
			return { textures: view.actions[action], playback: { kind, fps } };
		},
		elapsedFor: (entity) => {
			const worker = entity.worker;
			if (!worker || worker.state !== "working" || worker.action === "idle") {
				return undefined;
			}
			const phase = activePhaseOf(worker);
			return phase ? phase.duration - worker.timer : undefined;
		},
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
