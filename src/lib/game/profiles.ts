import type { ViewerProfile } from "#lib/domain/viewer.js";
import {
	toViewerProfile,
	type ViewerRecord,
} from "#lib/domain/viewer-record.js";
import { logger } from "#lib/logger.js";
import { VIEWER_TIMEOUT_MS } from "./config.js";
import type { GameRuntime } from "./context.js";
import { spawnViewer } from "./spawn.js";
import { applyViewerState } from "./viewer-state.js";
import { findViewer } from "./viewers.js";

export function captureProfile(ctx: GameRuntime, viewer: ViewerProfile): void {
	if (viewer.bot) return;
	ctx.profiles.upsert([{ ...viewer, updatedAt: ctx.clock.nowMs() }]);
}

export function spawnStoredViewers(
	ctx: GameRuntime,
	records: readonly ViewerRecord[],
): void {
	const now = ctx.clock.nowMs();
	for (const profile of records) {
		if (findViewer(ctx.world, profile.userId)) continue;

		if (now - profile.lastSeen < VIEWER_TIMEOUT_MS) {
			const entity = spawnViewer(ctx, toViewerProfile(profile));
			applyViewerState(ctx, entity, profile);
		} else {
			logger.info(
				`[viewers] keep ${profile.user} (${profile.userId}) off-screen, idle ${Math.round((now - profile.lastSeen) / 3_600_000)}h`,
			);
		}
	}
}
