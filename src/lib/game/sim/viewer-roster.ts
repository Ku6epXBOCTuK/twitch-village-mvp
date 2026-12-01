import type { With } from "miniplex";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import { toViewerProfile } from "#lib/domain/viewer-record.js";
import { logger } from "#lib/logger.js";
import type { CorePort } from "../runtime/ports.js";
import { VIEWER_LIMIT, VIEWER_TIMEOUT_MS } from "./config.js";
import { captureProfile } from "./profiles.js";
import { spawnViewer } from "./spawn.js";
import type { Entity, ViewerIdentity } from "./types.js";
import type { ViewerStateController } from "./viewer-state.js";
import { findViewer } from "./viewers.js";

export interface ViewerRoster {
	join(identity: ViewerIdentity, options?: { bot?: boolean }): void;
	removeBots(): void;
	reapExpired(): void;
	restoreStored(records: readonly ViewerRecord[]): void;
}

export function createViewerRoster(
	ctx: CorePort,
	viewerState: ViewerStateController,
): ViewerRoster {
	const join: ViewerRoster["join"] = (identity, options) => {
		const now = ctx.clock.nowMs();
		const existing = findViewer(ctx.world, identity.userId);
		if (existing) {
			existing.viewer.user = identity.user;
			existing.viewer.login = identity.login;
			existing.viewer.lastSeen = now;
			viewerState.applyStored(ctx, existing, identity.userId);
			captureProfile(ctx, existing.viewer);
			return;
		}

		const viewers = ctx.world.with("viewer");
		if (viewers.entities.length >= VIEWER_LIMIT) {
			let oldest = viewers.entities[0];
			for (const candidate of viewers.entities) {
				if (!oldest || candidate.viewer.lastSeen < oldest.viewer.lastSeen) {
					oldest = candidate;
				}
			}
			if (oldest) {
				captureProfile(ctx, oldest.viewer);
				ctx.world.remove(oldest);
			}
		}

		const viewer = {
			...identity,
			lastSeen: now,
			bot: options?.bot ?? false,
		};
		const entity = spawnViewer(ctx, viewer);
		viewerState.applyStored(ctx, entity, identity.userId);
		captureProfile(ctx, viewer);
	};

	return {
		join,

		removeBots() {
			const toRemove: With<Entity, "viewer">[] = [];
			for (const entity of ctx.world.with("viewer")) {
				if (entity.viewer.bot) toRemove.push(entity);
			}
			for (const entity of toRemove) {
				ctx.world.remove(entity);
			}
		},

		reapExpired() {
			const now = ctx.clock.nowMs();
			const expired: With<Entity, "viewer">[] = [];
			for (const entity of ctx.world.with("viewer")) {
				if (now - entity.viewer.lastSeen > VIEWER_TIMEOUT_MS) {
					expired.push(entity);
				}
			}
			if (expired.length === 0) return;
			for (const entity of expired) {
				logger.info(
					`[viewer-timeout] removing ${entity.viewer.user} (${entity.viewer.userId}), idle ${Math.round((now - entity.viewer.lastSeen) / 3_600_000)}h`,
				);
				captureProfile(ctx, entity.viewer);
				ctx.world.remove(entity);
			}
		},

		restoreStored(records) {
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
		},
	};
}
