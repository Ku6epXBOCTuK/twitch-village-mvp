import type { RenderContext } from "../render-context.js";
import { createAnimalRenderSystem } from "./animal-render.js";
import { createCameraSystem } from "./camera.js";
import { createEffectRunnerSystem } from "./effect-runner.js";
import { createMapRenderSystem } from "./map-render.js";
import { createSpotlightSystem } from "./spotlight.js";
import { createWinterDecorRenderSystem } from "./winter-decor-render.js";
import { createTimelineVisualSystem } from "./timeline-visual.js";
import type { RenderSystemGroup, System } from "./types.js";
import { createViewerRenderSystem } from "./viewer-render.js";

export function renderGroups(): RenderSystemGroup[] {
	return [
		{
			name: "render",
			factories: [
				createEffectRunnerSystem,
				createTimelineVisualSystem,
				createCameraSystem,
				createMapRenderSystem,
				createWinterDecorRenderSystem,
				createAnimalRenderSystem,
				createViewerRenderSystem,
				createSpotlightSystem,
			],
		},
	];
}

export function createRenderSystems(ctx: RenderContext): System[] {
	return renderGroups().flatMap((group) =>
		group.factories.map((factory) => factory(ctx)),
	);
}
