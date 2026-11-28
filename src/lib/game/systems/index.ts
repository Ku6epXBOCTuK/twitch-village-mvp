import type { GameContext } from "../context.js";
import type { RenderContext } from "../render-context.js";
import { createAnimalRenderSystem } from "./animal-render.js";
import { createEffectRunnerSystem } from "./effect-runner.js";
import { createMapRenderSystem } from "./map-render.js";
import { createMeasureSystem } from "./measure.js";
import type { RenderSystemGroup, System, SystemGroup } from "./types.js";
import { createViewerPersistenceSystem } from "./viewer-persistence.js";
import { createViewerRenderSystem } from "./viewer-render.js";
import { createViewerTimeoutSystem } from "./viewer-timeout.js";
import { createWalkSystem } from "./walk.js";
import { createWorkSystem } from "./work.js";

export function logicGroups(): SystemGroup[] {
	return [
		{
			name: "viewers",
			factories: [
				createMeasureSystem,
				createWalkSystem,
				createWorkSystem,
				createViewerTimeoutSystem,
				createViewerPersistenceSystem,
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
				createMapRenderSystem,
				createAnimalRenderSystem,
				createViewerRenderSystem,
			],
		},
	];
}

export function createLogicSystems(ctx: GameContext): System[] {
	return logicGroups().flatMap((group) =>
		group.factories.map((factory) => factory(ctx)),
	);
}

export function createRenderSystems(ctx: RenderContext): System[] {
	return renderGroups().flatMap((group) =>
		group.factories.map((factory) => factory(ctx)),
	);
}
