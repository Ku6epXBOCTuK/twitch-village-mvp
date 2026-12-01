import type { ViewerProfile } from "#lib/domain/viewer.js";
import {
	toViewerProfile,
	type ViewerRecord,
} from "#lib/domain/viewer-record.js";
import { logger } from "#lib/logger.js";
import type {
	ClockPort,
	ProfilePort,
	RngPort,
	SettingsPort,
	ViewportPort,
	WorldPort,
} from "../runtime/ports.js";
import { VIEWER_TIMEOUT_MS } from "./config.js";
import { spawnViewer } from "./spawn.js";
import type { ViewerStateController } from "./viewer-state.js";
import { findViewer } from "./viewers.js";

type StoredViewersPort = WorldPort &
	ClockPort &
	RngPort &
	ViewportPort &
	SettingsPort &
	ProfilePort;

export function captureProfile(
	ctx: ClockPort & ProfilePort,
	viewer: ViewerProfile,
): void {
	if (viewer.bot) return;
	ctx.profiles.upsert([{ ...viewer, updatedAt: ctx.clock.nowMs() }]);
}

export function spawnStoredViewers(
	ctx: StoredViewersPort,
	records: readonly ViewerRecord[],
	viewerState: ViewerStateController,
): void {
	const now = ctx.clock.nowMs();
	for (const profile of records) {
		if (findViewer(ctx.world, profile.userId)) continue;

		if (now - profile.lastSeen < VIEWER_TIMEOUT_MS) {
			const entity = spawnViewer(ctx, toViewerProfile(profile));
			viewerState.apply(ctx, entity, profile);
		} else {
			logger.info(
				`[viewers] keep ${profile.user} (${profile.userId}) off-screen, idle ${Math.round((now - profile.lastSeen) / 3_600_000)}h`,
			);
		}
	}
}
