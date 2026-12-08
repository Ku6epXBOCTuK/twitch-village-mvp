import type { GameRuntime } from "../context.js";
import { createCameraDirectorSystem } from "./camera-director.js";
import { createCameraFollowSystem } from "./camera-follow.js";
import { createCameraMotionSystem } from "./camera-motion.js";
import { createInterestSystem } from "./interest.js";
import { createMeasureSystem } from "./measure.js";
import { createTimelineSystem } from "./timeline.js";
import type { LogicSystemGroup, System } from "./types.js";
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
				createTimelineSystem,
				createCameraFollowSystem,
				createCameraMotionSystem,
			],
		},
	];
}

export function createLogicSystems(ctx: GameRuntime): System[] {
	return logicGroups().flatMap((group) =>
		group.factories.map((factory) => factory(ctx)),
	);
}
