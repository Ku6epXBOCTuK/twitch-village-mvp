import { Container, Graphics, Texture } from "pixi.js";
import type { GameAssets } from "./assets.js";
import { ensureCamera } from "./camera.js";
import {
	createGameRuntime,
	type GameRuntime,
	type GameRuntimeOptions,
} from "./context.js";
import type { GameLevel } from "./level.js";
import { createRenderRegistry, type RenderContext } from "./render-context.js";
import type { GameSettingsOverrides } from "./settings.js";
import type { ForestTree } from "./tiles/forest.js";
import { createRng, generateMap } from "./tiles/index.js";
import type { BodyEntity, Entity } from "./types.js";

export function makeEntity(overrides: Partial<Entity> = {}): BodyEntity {
	return {
		position: { x: 0, y: 0 },
		size: { width: 32, height: 32 },
		scale: 1,
		walker: { direction: 1, heading: 0, speed: 60, timer: 10 },
		...overrides,
	};
}

export function makeGameLevel(forest: readonly ForestTree[] = []): GameLevel {
	return { terrain: generateMap(16, 16, createRng(1)), forest };
}

export function makeGameRuntime(
	entities: Entity[] = [],
	overrides: Partial<GameRuntimeOptions> = {},
): GameRuntime {
	const game = createGameRuntime({
		screen: { width: 800, height: 600 },
		profiles: { upsert: () => {}, get: () => undefined },
		level: makeGameLevel(),
		nowMs: () => 0,
		rng: () => 0.5,
		measureText: () => ({ width: 10, height: 10 }),
		...overrides,
	});
	for (const entity of entities) game.world.add(entity);
	return game;
}

type RenderContextOverrides = Partial<
	Omit<RenderContext["render"], "camera">
> & {
	game?: GameRuntime;
	settings?: GameSettingsOverrides;
	layout?: GameRuntimeOptions["layout"];
	screen?: GameRuntimeOptions["screen"];
};

export function makeRenderContext(
	entities: Entity[] = [],
	{
		game: providedGame,
		settings,
		layout,
		screen,
		...renderOverrides
	}: RenderContextOverrides = {},
): RenderContext {
	const game =
		providedGame ??
		makeGameRuntime(entities, {
			settings,
			...(layout ? { layout } : {}),
			...(screen ? { screen } : {}),
		});
	const camera = ensureCamera(game);
	return {
		game,
		render: {
			app: { stage: new Container(), renderer: { render: () => {} } },
			assets: makeGameAssets(),
			layers: {
				content: new Container(),
				world: new Container(),
				spotlight: new Container(),
				window: new Container(),
				mask: new Graphics(),
			},
			registry: createRenderRegistry(),
			camera,
			effects: {
				play: () => false,
				playAt: () => false,
				stop: () => {},
				stopAll: () => {},
				isPlaying: () => false,
				update: () => {},
				dispose: () => {},
			},
			...renderOverrides,
		},
	};
}

export function makeGameAssets(
	options: { textures?: Texture[]; tiles?: GameAssets["tiles"] } = {},
): GameAssets {
	const textures = options.textures ?? [Texture.EMPTY];
	return {
		player: { walkRight: textures, idleFront: textures },
		playerActions: {
			chop: textures,
			mine: textures,
			farm: textures,
			water: textures,
		},
		animals: {
			chicken: textures,
			cow: textures,
			pig: textures,
			sheep: textures,
		},
		tiles: options.tiles ?? ({} as GameAssets["tiles"]),
		trees: { large: Texture.EMPTY, small: textures },
	};
}
