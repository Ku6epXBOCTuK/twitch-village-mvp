import type { With } from "miniplex";
import { mergeRecord, toViewerProfile } from "#lib/domain/viewer-record.js";
import type { GameContext } from "./context.js";
import type { Entity } from "./types.js";

export function captureProfile(
	ctx: GameContext,
	entity: With<Entity, "viewer">,
): void {
	if (entity.viewer.bot) return;

	ctx.viewerProfiles.set(
		entity.viewer.userId,
		mergeRecord(
			ctx.viewerProfiles.get(entity.viewer.userId),
			toViewerProfile(entity.viewer),
			ctx.now(),
		),
	);
}
