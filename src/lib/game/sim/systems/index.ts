import type { GameRuntime } from "../../runtime/context.js";
import { createCameraDirectorSystem } from "./camera-director.js";
import { createInterestSystem } from "./interest.js";
import { createMeasureSystem } from "./measure.js";
import type { LogicSystemGroup, System } from "./types.js";
import { createViewerTimeoutSystem } from "./viewer-timeout.js";
import { createWalkSystem } from "./walk.js";
import { createWorkSystem } from "./work.js";

export function logicGroups(): LogicSystemGroup[] {
	return [
		{
			name: "viewers",
			factories: [
				createMeasureSystem,
				createWalkSystem,
				createWorkSystem,
				createInterestSystem,
				createCameraDirectorSystem,
				createViewerTimeoutSystem,
			],
		},
	];
}

export function createLogicSystems(ctx: GameRuntime): System[] {
	return logicGroups().flatMap((group) =>
		group.factories.map((factory) => factory(ctx)),
	);
}
