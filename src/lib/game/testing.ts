import { World } from "miniplex";
import { okAsync } from "neverthrow";
import { Container, Texture } from "pixi.js";
import { ViewerStore } from "#lib/features/persistence/viewer-store.js";
import type { GameAssets } from "./assets.js";
import type { GameContext } from "./context.js";
import type { EffectContext } from "./render-context.js";
import { defaultSettings } from "./settings.js";
import type { Entity } from "./types.js";

export function makeGameContext(
	entities: Entity[] = [],
	overrides: Partial<GameContext> = {},
): GameContext {
	const world = new World<Entity>();
	for (const entity of entities) world.add(entity);

	return {
		world,
		screen: { width: 800, height: 600 },
		settings: defaultSettings(),
		viewerStore: new ViewerStore({
			load: () => okAsync([]),
			save: () => okAsync(undefined),
		}),
		viewersDirty: false,
		viewerProfiles: new Map(),
		forest: [],
		now: () => 0,
		rng: () => 0.5,
		measureText: () => ({ width: 10, height: 10 }),
		...overrides,
	};
}

export function makeEffectContext(
	entities: Entity[] = [],
	overrides: Partial<EffectContext> = {},
): EffectContext {
	return {
		...makeGameContext(entities),
		worldLayer: new Container(),
		app: { stage: new Container() },
		...overrides,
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
