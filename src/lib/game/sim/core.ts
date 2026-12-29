import type { Season } from "#lib/domain/season.js";
import type { World } from "miniplex";
import { randomAnimalKind } from "./animals.js";
import type { CorePort } from "./context.js";
import { setSeason as writeSeason } from "./season.js";
import { spawnAnimal as createAnimal } from "./spawn.js";
import type { System } from "./systems/types.js";
import type { TimelineId } from "./timeline-ids.js";
import type { AnimalKind, Entity, ViewerIdentity, WorkKind } from "./types.js";
import type { ViewerCommandService } from "./viewer-commands.js";
import type { ViewerRoster } from "./viewer-roster.js";

export interface GameCore {
	readonly world: World<Entity>;
	step(dt: number): void;
	spawnAnimal(kind?: AnimalKind): Entity;
	joinViewer(identity: ViewerIdentity, options?: { bot?: boolean }): void;
	assignJob(userId: string, kind: WorkKind): void;
	cancelJob(userId: string): void;
	react(userId: string): void;
	playTimeline(definitionId: TimelineId, userId: string): void;
	setSeason(season: Season): void;
	removeBots(): void;
	dispose(): void;
}

export function createGameCore(
	ctx: CorePort,
	logicSystems: readonly System[],
	roster: ViewerRoster,
	commands: ViewerCommandService,
): GameCore {
	return {
		world: ctx.world,

		step(dt: number) {
			for (const system of logicSystems) system(dt);
		},

		spawnAnimal: (kind?: AnimalKind) =>
			createAnimal(ctx, kind ?? randomAnimalKind(ctx.rng.next)),

		joinViewer: roster.join,
		removeBots: roster.removeBots,

		assignJob: commands.assignJob,
		cancelJob: commands.cancelJob,
		react: commands.react,
		playTimeline: commands.playTimeline,
		setSeason: (season) => writeSeason(ctx.world, season),

		dispose() {
			for (const system of logicSystems) system.dispose?.();
			ctx.world.clear();
		},
	};
}
