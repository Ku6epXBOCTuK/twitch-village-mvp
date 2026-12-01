import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import {
	VIEWER_STATE_VERSION,
	type ViewerState,
	viewerStateContentKey,
} from "#lib/domain/viewer-state.js";
import type { ClockPort, ProfilePort, WorldPort } from "../runtime/ports.js";
import type { ViewerEntity } from "./types.js";
import { assignWorker, cancelWorker } from "./work/assign.js";

const appliedAt = new WeakMap<ViewerEntity, number>();

function stateOf(entity: ViewerEntity): ViewerState {
	const state: ViewerState = { version: VIEWER_STATE_VERSION };
	if (entity.worker) state.job = entity.worker.kind;
	return state;
}

export function captureViewerState(
	ctx: ClockPort & ProfilePort,
	entity: ViewerEntity,
): void {
	if (entity.viewer.bot) return;
	const now = ctx.clock.nowMs();
	appliedAt.set(entity, now);
	ctx.profiles.upsert([
		{ ...entity.viewer, state: stateOf(entity), updatedAt: now },
	]);
}

export function applyViewerState(
	ctx: WorldPort,
	entity: ViewerEntity,
	record: ViewerRecord,
): void {
	const state = record.state;
	if (!state || state.version !== VIEWER_STATE_VERSION) return;
	if (record.updatedAt <= (appliedAt.get(entity) ?? Number.NEGATIVE_INFINITY)) {
		return;
	}
	appliedAt.set(entity, record.updatedAt);
	if (state.job) assignWorker(ctx, entity, state.job);
	else cancelWorker(ctx, entity);
}

export function applyStoredViewerState(
	ctx: WorldPort & ProfilePort,
	entity: ViewerEntity,
	userId: string,
): void {
	const record = ctx.profiles.get(userId);
	if (record) applyViewerState(ctx, entity, record);
}

export function snapshotViewerStates(
	ctx: WorldPort & ClockPort & ProfilePort,
): void {
	for (const entity of ctx.world.with(
		"viewer",
		"position",
		"scale",
		"walker",
	)) {
		if (entity.viewer.bot) continue;
		const state = stateOf(entity);
		const current = ctx.profiles.get(entity.viewer.userId)?.state;
		if (
			current &&
			viewerStateContentKey(current) === viewerStateContentKey(state)
		) {
			continue;
		}
		captureViewerState(ctx, entity);
	}
}

export function restoreViewerStates(
	ctx: WorldPort,
	records: readonly ViewerRecord[],
): void {
	const byUserId = new Map(records.map((record) => [record.userId, record]));
	for (const entity of ctx.world.with(
		"viewer",
		"position",
		"scale",
		"walker",
	)) {
		const record = byUserId.get(entity.viewer.userId);
		if (record) applyViewerState(ctx, entity, record);
	}
}
