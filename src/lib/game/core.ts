import type { World } from "miniplex";
import { randomAnimalKind } from "./animals.js";
import { VIEWER_LIMIT, WORK_WALK_SPEED } from "./config.js";
import type { GameContext } from "./context.js";
import { reactToViewer } from "./interest/signals.js";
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
	react(userId: string): void;
	removeBots(): void;
	dispose(): void;
}

export function createGameCore(
	ctx: GameContext,
	systems: readonly System[],
): GameCore {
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
			const now = ctx.now();
			const existing = findViewer(ctx.world, identity.userId);
			if (existing) {
				existing.viewer.user = identity.user;
				existing.viewer.login = identity.login;
				existing.viewer.lastSeen = now;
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
			spawnViewer(ctx, viewer);
			captureProfile(ctx, viewer);
		},

		chop: (userId: string) => assignJob(userId, "chop"),

		plant: (userId: string) => assignJob(userId, "plant"),

		mine: (userId: string) => assignJob(userId, "mine"),

		react: (userId) => {
			const entity = findViewer(ctx.world, userId);
			if (entity) reactToViewer(ctx.world, entity, ctx.seconds());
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
			for (const system of systems) system.dispose?.();
			ctx.world.clear();
		},
	};
}
