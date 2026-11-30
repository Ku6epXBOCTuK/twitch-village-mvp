import { Container, Graphics, Texture } from "pixi.js";
import type { GameAssets } from "./assets.js";
import { ensureCamera } from "./camera.js";
import {
	createGameContext,
	type GameContext,
	type GameContextOptions,
} from "./context.js";
import type { GameLevel } from "./level.js";
import { createRenderRegistry, type EffectContext } from "./render-context.js";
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

type EffectContextOverrides = Partial<Omit<EffectContext, "settings">> & {
	settings?: GameSettingsOverrides;
};

export function makeGameContext(
	entities: Entity[] = [],
	overrides: Partial<GameContextOptions> = {},
): GameContext {
	const ctx = createGameContext({
		screen: { width: 800, height: 600 },
		profiles: { upsert: () => {}, get: () => undefined },
		level: makeGameLevel(),
		now: () => 0,
		rng: () => 0.5,
		measureText: () => ({ width: 10, height: 10 }),
		...overrides,
	});
	for (const entity of entities) ctx.world.add(entity);
	return ctx;
}

export function makeEffectContext(
	entities: Entity[] = [],
	{ settings, ...rest }: EffectContextOverrides = {},
): EffectContext {
	const ctx = makeGameContext(entities, { settings });
	return {
		...ctx,
		contentLayer: new Container(),
		worldLayer: new Container(),
		spotlightLayer: new Container(),
		windowLayer: new Container(),
		contentMask: new Graphics(),
		app: { stage: new Container() },
		registry: createRenderRegistry(),
		camera: ensureCamera(ctx),
		...rest,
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
