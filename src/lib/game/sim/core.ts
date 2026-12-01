import type { World } from "miniplex";
import type { CorePort } from "../runtime/ports.js";
import { randomAnimalKind } from "./animals.js";
import { VIEWER_LIMIT } from "./config.js";
import { reactToViewer } from "./interest/signals.js";
import { captureProfile } from "./profiles.js";
import { spawnAnimal as createAnimal, spawnViewer } from "./spawn.js";
import type { System } from "./systems/types.js";
import type { AnimalKind, Entity, ViewerIdentity, WorkKind } from "./types.js";
import type { ViewerStateController } from "./viewer-state.js";
import { findViewer } from "./viewers.js";
import { assignWorker, cancelWorker } from "./work/assign.js";

export interface GameCore {
	readonly world: World<Entity>;
	step(dt: number): void;
	spawnAnimal(kind?: AnimalKind): Entity;
	joinViewer(identity: ViewerIdentity, options?: { bot?: boolean }): void;
	assignJob(userId: string, kind: WorkKind): void;
	cancelJob(userId: string): void;
	chop(userId: string): void;
	plant(userId: string): void;
	mine(userId: string): void;
	react(userId: string): void;
	removeBots(): void;
	dispose(): void;
}

export function createGameCore(
	ctx: CorePort,
	logicSystems: readonly System[],
	viewerState: ViewerStateController,
): GameCore {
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
		world: ctx.world,

		assignJob,
		cancelJob,

		step(dt: number) {
			for (const system of logicSystems) system(dt);
		},

		spawnAnimal: (kind?: AnimalKind) =>
			createAnimal(ctx, kind ?? randomAnimalKind(ctx.rng.next)),

		joinViewer: (identity: ViewerIdentity, options?: { bot?: boolean }) => {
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
					if (!oldest || candidate.viewer.lastSeen < oldest.viewer.lastSeen)
						oldest = candidate;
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
		},

		chop: (userId: string) => assignJob(userId, "chop"),

		plant: (userId: string) => assignJob(userId, "plant"),

		mine: (userId: string) => assignJob(userId, "mine"),

		react: (userId) => {
			const entity = findViewer(ctx.world, userId);
			if (entity) reactToViewer(ctx.world, entity, ctx.clock.nowSec());
		},

		removeBots: () => {
			const toRemove: Entity[] = [];
			for (const entity of ctx.world.with("viewer")) {
				if (entity.viewer.bot) toRemove.push(entity);
			}
			for (const entity of toRemove) {
				ctx.world.remove(entity);
			}
		},

		dispose() {
			for (const system of logicSystems) system.dispose?.();
			ctx.world.clear();
		},
	};
}
