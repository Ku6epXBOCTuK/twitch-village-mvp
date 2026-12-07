import {
	createViewportController,
	type ViewportController,
} from "../runtime/context.js";
import {
	createGameRuntime,
	type GameRuntime,
	type GameRuntimeOptions,
} from "./context.js";
import type { WidgetMode } from "./layout.js";
import {
	createDefaultCookingStations,
	createDefaultResourceSources,
	createDefaultRestSources,
	type GameLevel,
} from "./level.js";
import {
	defaultSettings,
	type GameSettingsOverrides,
	resolveSettings,
} from "./settings.js";
import { createDefaultTerrain, createRng, generateMap } from "./tiles/index.js";
import type {
	BodyEntity,
	CookingStationInstance,
	Entity,
	Position,
	ResourceSourceInstance,
	RestSourceInstance,
	Size,
	WorkSurfaceKind,
} from "./types.js";
import { generateWorkSurfaces } from "./work-surfaces.js";

export function makeEntity(overrides: Partial<Entity> = {}): BodyEntity {
	return {
		position: { x: 0, y: 0 },
		size: { width: 32, height: 32 },
		scale: 1,
		walker: { direction: 1, heading: 0, speed: 60, timer: 10 },
		...overrides,
	};
}

export function makeGameLevel(
	positionsByKind: Partial<Record<WorkSurfaceKind, readonly Position[]>> = {},
	resourceSources: readonly ResourceSourceInstance[] = createDefaultResourceSources(),
	restSources: readonly RestSourceInstance[] = createDefaultRestSources(),
	cookingStations: readonly CookingStationInstance[] = createDefaultCookingStations(),
): GameLevel {
	const { surfaces, workPoints } = generateWorkSurfaces(
		createDefaultTerrain(),
		{ x: 0, y: 0 },
		positionsByKind,
	);
	return {
		terrain: generateMap(16, 16, createRng(1)),
		surfaces,
		resourceSources,
		restSources,
		cookingStations,
		workPoints,
	};
}

export function makeViewportController(
	screen: Size = { width: 800, height: 600 },
	mode: WidgetMode = "active",
): ViewportController {
	return createViewportController(screen, mode);
}

type GameRuntimeTestOverrides = Partial<
	Omit<GameRuntimeOptions, "viewport" | "settings">
> & {
	viewport?: GameRuntimeOptions["viewport"];
	screen?: Size;
	mode?: WidgetMode;
	settings?: GameSettingsOverrides;
};

export function makeGameRuntime(
	entities: Entity[] = [],
	{
		screen,
		mode,
		viewport,
		settings,
		...overrides
	}: GameRuntimeTestOverrides = {},
): GameRuntime {
	const resolvedViewport =
		viewport ??
		createViewportController(screen ?? { width: 800, height: 600 }, mode).view;
	const game = createGameRuntime({
		viewport: resolvedViewport,
		profiles: { upsert: () => {}, get: () => undefined },
		level: makeGameLevel(),
		nowMs: () => 0,
		rng: () => 0.5,
		measureText: () => ({ width: 10, height: 10 }),
		...overrides,
		settings: resolveSettings(settings ?? defaultSettings()),
	});
	for (const entity of entities) game.world.add(entity);
	return game;
}
