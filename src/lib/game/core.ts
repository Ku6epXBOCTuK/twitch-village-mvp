import type { World } from "miniplex";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import { toViewerProfile } from "#lib/domain/viewer-record.js";
import { logger } from "#lib/logger.js";
import { randomAnimalKind } from "./animals.js";
import { VIEWER_TIMEOUT_MS, WORK_WALK_SPEED } from "./config.js";
import type { GameContext } from "./context.js";
import { captureProfile } from "./profiles.js";
import { spawnAnimal as createAnimal, spawnViewer } from "./spawn.js";
import type { System } from "./systems/types.js";
import type { AnimalKind, Entity, ViewerIdentity, WorkKind } from "./types.js";
import { findViewer } from "./viewers.js";
import { JOB_RECIPES } from "./work/recipes.js";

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
	removeBots(): void;
	restoreProfiles(records: readonly ViewerRecord[]): void;
	snapshotProfiles(): ViewerRecord[];
	dispose(): void;
}

export function createGameCore(
	ctx: GameContext,
	systems: readonly System[],
): GameCore {
	const restoreProfiles = (records: readonly ViewerRecord[]) => {
		const now = ctx.now();
		for (const profile of records) {
			const current = ctx.viewerProfiles.get(profile.userId);
			if (current && current.updatedAt >= profile.updatedAt) continue;
			ctx.viewerProfiles.set(profile.userId, profile);

			if (findViewer(ctx.world, profile.userId)) continue;

			if (now - profile.lastSeen < VIEWER_TIMEOUT_MS) {
				spawnViewer(ctx, toViewerProfile(profile));
			} else {
				logger.info(
					`[viewers] keep ${profile.user} (${profile.userId}) off-screen, idle ${Math.round((now - profile.lastSeen) / 3_600_000)}h`,
				);
			}
		}
	};

	const snapshotProfiles = () => {
		for (const entity of ctx.world.with("viewer")) {
			captureProfile(ctx, entity);
		}
		return [...ctx.viewerProfiles.values()];
	};

	const assignJob = (userId: string, kind: WorkKind) => {
		const entity = findViewer(ctx.world, userId);
		if (!entity?.position || !entity.walker) return;
		const speed = entity.worker?.speed ?? entity.walker.speed;
		entity.walker.speed = WORK_WALK_SPEED;
		entity.walker.target = undefined;
		ctx.world.update(entity, "worker", {
			kind,
			action: JOB_RECIPES[kind].phases[0].action,
			phaseIndex: 0,
			state: "walking",
			target: undefined,
			targetRef: undefined,
			pointIndex: 0,
			carrying: {},
			subroutine: undefined,
			timer: 0,
			speed,
		});
	};

	const cancelJob = (userId: string) => {
		const entity = findViewer(ctx.world, userId);
		if (!entity?.worker) return;
		const speed = entity.worker.speed;
		if (entity.walker) {
			entity.walker.speed = speed;
			entity.walker.target = undefined;
		}
		ctx.world.removeComponent(entity, "worker");
	};

	return {
		world: ctx.world,

		assignJob,
		cancelJob,

		step(dt: number) {
			for (const system of systems) system(dt);
		},

		spawnAnimal: (kind?: AnimalKind) =>
			createAnimal(ctx, kind ?? randomAnimalKind(ctx.rng)),

		joinViewer: (identity: ViewerIdentity, options?: { bot?: boolean }) => {
			const existing = findViewer(ctx.world, identity.userId);
			if (existing) {
				existing.viewer.user = identity.user;
				existing.viewer.login = identity.login;
				existing.viewer.lastSeen = ctx.now();
				ctx.viewersDirty = true;
				return;
			}

			spawnViewer(ctx, {
				...identity,
				lastSeen: ctx.now(),
				bot: options?.bot ?? false,
			});
			ctx.viewersDirty = true;
		},

		chop: (userId: string) => assignJob(userId, "chop"),

		plant: (userId: string) => assignJob(userId, "plant"),

		mine: (userId: string) => assignJob(userId, "mine"),

		removeBots: () => {
			const toRemove: Entity[] = [];
			for (const entity of ctx.world.with("viewer")) {
				if (entity.viewer.bot) toRemove.push(entity);
			}
			for (const entity of toRemove) {
				ctx.world.remove(entity);
			}
			if (toRemove.length > 0) ctx.viewersDirty = true;
		},

		restoreProfiles,
		snapshotProfiles,

		dispose() {
			for (const system of systems) system.dispose?.();
			ctx.world.clear();
		},
	};
}
