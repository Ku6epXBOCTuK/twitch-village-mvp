import type { ClockPort, ProfilePort, WorldPort } from "./context.js";
import { reactToViewer } from "./interest/signals.js";
import { clearTimelines } from "./timeline.js";
import type { TimelineId } from "./timeline-ids.js";
import type { WorkKind } from "./types.js";
import type { ViewerStateController } from "./viewer-state.js";
import { findViewer } from "./viewers.js";
import { assignWorker, cancelWorker } from "./work/assign.js";

type ViewerCommandDeps = WorldPort & ClockPort & ProfilePort;

export interface ViewerCommandService {
	assignJob(userId: string, kind: WorkKind): void;
	cancelJob(userId: string): void;
	react(userId: string): void;
	playTimeline(definitionId: TimelineId, userId: string): void;
}

export function createViewerCommandService(
	ctx: ViewerCommandDeps,
	viewerState: ViewerStateController,
): ViewerCommandService {
	const assignJob = (userId: string, kind: WorkKind) => {
		const entity = findViewer(ctx.world, userId);
		if (!entity) return;
		assignWorker(ctx, entity, kind);
		viewerState.capture(ctx, entity);
	};

	const cancelJob = (userId: string) => {
		const entity = findViewer(ctx.world, userId);
		if (!entity) return;
		cancelWorker(ctx, entity);
		viewerState.capture(ctx, entity);
	};

	return {
		assignJob,
		cancelJob,
		react(userId) {
			const entity = findViewer(ctx.world, userId);
			if (entity) reactToViewer(ctx.world, entity, ctx.clock.nowSec());
		},
		playTimeline(definitionId, userId) {
			const entity = findViewer(ctx.world, userId);
			if (!entity) return;
			clearTimelines(ctx.world);
			ctx.world.add({
				timeline: { definitionId, target: entity, elapsed: 0, segment: 0 },
			});
		},
	};
}
