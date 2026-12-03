import type { ClockPort, ProfilePort, WorldPort } from "../runtime/ports.js";
import { reactToViewer } from "./interest/signals.js";
import type { WorkKind } from "./types.js";
import type { ViewerStateController } from "./viewer-state.js";
import { findViewer } from "./viewers.js";
import { assignWorker, cancelWorker } from "./work/assign.js";

type ViewerCommandDeps = WorldPort & ClockPort & ProfilePort;

export interface ViewerCommandService {
	assignJob(userId: string, kind: WorkKind): void;
	cancelJob(userId: string): void;
	chop(userId: string): void;
	plant(userId: string): void;
	mine(userId: string): void;
	fish(userId: string): void;
	react(userId: string): void;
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
		chop: (userId) => assignJob(userId, "chop"),
		plant: (userId) => assignJob(userId, "plant"),
		mine: (userId) => assignJob(userId, "mine"),
		fish: (userId) => assignJob(userId, "fish"),
		react(userId) {
			const entity = findViewer(ctx.world, userId);
			if (entity) reactToViewer(ctx.world, entity, ctx.clock.nowSec());
		},
	};
}
