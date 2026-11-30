import type { GameRuntime } from "../context.js";
import type { RenderContext } from "../render-context.js";
import { createAnimalRenderSystem } from "./animal-render.js";
import { createCameraSystem } from "./camera.js";
import { createCameraDirectorSystem } from "./camera-director.js";
import { createCameraFocusSystem } from "./camera-focus.js";
import { createEffectRunnerSystem } from "./effect-runner.js";
import { createInterestSystem } from "./interest.js";
import { createMapRenderSystem } from "./map-render.js";
import { createMeasureSystem } from "./measure.js";
import { createSpotlightSystem } from "./spotlight.js";
import type { RenderSystemGroup, System, SystemGroup } from "./types.js";
import { createViewerRenderSystem } from "./viewer-render.js";
import { createViewerTimeoutSystem } from "./viewer-timeout.js";
import { createWalkSystem } from "./walk.js";
import { createWorkSystem } from "./work.js";

export function logicGroups(): SystemGroup<GameRuntime>[] {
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

export function renderGroups(): RenderSystemGroup[] {
	return [
		{
			name: "render",
			factories: [
				createEffectRunnerSystem,
				createCameraFocusSystem,
				createCameraSystem,
				createMapRenderSystem,
				createAnimalRenderSystem,
				createViewerRenderSystem,
				createSpotlightSystem,
			],
		},
	];
}

export function createLogicSystems(ctx: GameRuntime): System[] {
	return logicGroups().flatMap((group) =>
		group.factories.map((factory) => factory(ctx)),
	);
}

export function createRenderSystems(ctx: RenderContext): System[] {
	return renderGroups().flatMap((group) =>
		group.factories.map((factory) => factory(ctx)),
	);
}
