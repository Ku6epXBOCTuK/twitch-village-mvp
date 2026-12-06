import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import {
	VIEWER_STATE_VERSION,
	type ViewerState,
	viewerStateContentKey,
} from "#lib/domain/viewer-state.js";
import type { ProfilePort, WorldPort } from "../runtime/ports.js";
import type { ViewerEntity } from "./types.js";
import { assignWorker, cancelWorker } from "./work/assign.js";

function stateOf(entity: ViewerEntity): ViewerState {
	const state: ViewerState = { version: VIEWER_STATE_VERSION };
	if (entity.worker) state.job = entity.worker.kind;
	return state;
}

export interface ViewerStateController {
	capture(ctx: ProfilePort, entity: ViewerEntity): void;
	apply(ctx: WorldPort, entity: ViewerEntity, record: ViewerRecord): void;
	applyStored(
		ctx: WorldPort & ProfilePort,
		entity: ViewerEntity,
		userId: string,
	): void;
	snapshot(ctx: WorldPort & ProfilePort): void;
	restore(ctx: WorldPort, records: readonly ViewerRecord[]): void;
}

export function createViewerStateController(): ViewerStateController {
	const appliedAt = new WeakMap<ViewerEntity, number>();

	const capture = (ctx: ProfilePort, entity: ViewerEntity) => {
		if (entity.viewer.bot) return;
		ctx.profiles.upsert([{ ...entity.viewer, state: stateOf(entity) }]);
		const revision = ctx.profiles.get(entity.viewer.userId)?.revision;
		if (revision !== undefined) appliedAt.set(entity, revision);
	};

	const apply = (
		ctx: WorldPort,
		entity: ViewerEntity,
		record: ViewerRecord,
	) => {
		const state = record.state;
		if (!state || state.version !== VIEWER_STATE_VERSION) return;
		if (
			record.revision <= (appliedAt.get(entity) ?? Number.NEGATIVE_INFINITY)
		) {
			return;
		}
		appliedAt.set(entity, record.revision);
		if (state.job) assignWorker(ctx, entity, state.job);
		else cancelWorker(ctx, entity);
	};

	return {
		capture,
		apply,
		applyStored(ctx, entity, userId) {
			const record = ctx.profiles.get(userId);
			if (record) apply(ctx, entity, record);
		},
		snapshot(ctx) {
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
				capture(ctx, entity);
			}
		},
		restore(ctx, records) {
			const byUserId = new Map(
				records.map((record) => [record.userId, record]),
			);
			for (const entity of ctx.world.with(
				"viewer",
				"position",
				"scale",
				"walker",
			)) {
				const record = byUserId.get(entity.viewer.userId);
				if (record) apply(ctx, entity, record);
			}
		},
	};
}
