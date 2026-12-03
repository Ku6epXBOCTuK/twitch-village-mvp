import type { World } from "miniplex";
import type { CorePort } from "../runtime/ports.js";
import { randomAnimalKind } from "./animals.js";
import { spawnAnimal as createAnimal } from "./spawn.js";
import type { System } from "./systems/types.js";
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
	chop(userId: string): void;
	plant(userId: string): void;
	mine(userId: string): void;
	fish(userId: string): void;
	react(userId: string): void;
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
		chop: commands.chop,
		plant: commands.plant,
		mine: commands.mine,
		fish: commands.fish,
		react: commands.react,

		dispose() {
			for (const system of logicSystems) system.dispose?.();
			ctx.world.clear();
		},
	};
}
