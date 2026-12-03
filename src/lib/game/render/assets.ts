import { Assets, Rectangle, Texture } from "pixi.js";
import { ASSETS, type AssetPath } from "#lib/assets/manifest.js";
import { asset } from "$app/paths";
import {
	ANIMAL_COLUMNS,
	ANIMAL_FRAME_COUNT,
	ANIMAL_FRAME_SIZE,
	ANIMAL_KINDS,
	ANIMAL_PATHS,
	type AnimalKind,
} from "../sim/animals.js";
import {
	PLAYER_ACTION_CLIPS,
	PLAYER_ACTION_COLUMNS,
	PLAYER_ACTION_FRAME_SIZE,
	PLAYER_ACTION_STRIDE_HEIGHT,
	PLAYER_CLIPS,
	PLAYER_COLUMNS,
	PLAYER_FRAME_SIZE,
	type PlayerAction,
	type PlayerClip,
} from "../sim/player.js";
import { ALL_TILES, TILE_SIZE, type TileId } from "../sim/tiles/index.js";

const SMALL_TREE_WIDTH = 32;
const SMALL_TREE_HEIGHT = 48;

export interface GameAssets {
	player: Record<PlayerClip, Texture[]>;
	playerActions: Record<PlayerAction, Texture[]>;
	animals: Record<AnimalKind, Texture[]>;
	tiles: Record<TileId, Texture>;
	trees: { large: Texture; small: Texture[] };
	props: { bridgeWood: Texture };
}

async function loadTexture(path: AssetPath): Promise<Texture> {
	const texture = await Assets.load<Texture>(asset(path));
	texture.source.scaleMode = "nearest";
	return texture;
}

export async function loadPlayer(): Promise<GameAssets["player"]> {
	const base = await loadTexture(ASSETS.player.base);

	const clips = {} as Record<PlayerClip, Texture[]>;
	for (const clip of Object.keys(PLAYER_CLIPS) as PlayerClip[]) {
		clips[clip] = PLAYER_CLIPS[clip].map((frame) => {
			const col = frame % PLAYER_COLUMNS;
			const row = Math.floor(frame / PLAYER_COLUMNS);
			return new Texture({
				source: base.source,
				frame: new Rectangle(
					col * PLAYER_FRAME_SIZE,
					row * PLAYER_FRAME_SIZE,
					PLAYER_FRAME_SIZE,
					PLAYER_FRAME_SIZE,
				),
			});
		});
	}
	return clips;
}

export async function loadPlayerActions(): Promise<
	GameAssets["playerActions"]
> {
	const base = await loadTexture(ASSETS.player.actions);

	const clips = {} as Record<PlayerAction, Texture[]>;
	for (const clip of Object.keys(PLAYER_ACTION_CLIPS) as PlayerAction[]) {
		clips[clip] = PLAYER_ACTION_CLIPS[clip].map((frame) => {
			const col = frame % PLAYER_ACTION_COLUMNS;
			const row = Math.floor(frame / PLAYER_ACTION_COLUMNS);
			return new Texture({
				source: base.source,
				frame: new Rectangle(
					col * PLAYER_ACTION_FRAME_SIZE,
					row * PLAYER_ACTION_STRIDE_HEIGHT,
					PLAYER_ACTION_FRAME_SIZE,
					PLAYER_ACTION_FRAME_SIZE,
				),
			});
		});
	}
	return clips;
}

export async function loadAnimals(): Promise<GameAssets["animals"]> {
	const animals = {} as GameAssets["animals"];
	for (const kind of ANIMAL_KINDS) {
		const base = await loadTexture(ANIMAL_PATHS[kind]);
		animals[kind] = Array.from({ length: ANIMAL_FRAME_COUNT }, (_, frame) => {
			const col = frame % ANIMAL_COLUMNS;
			const row = Math.floor(frame / ANIMAL_COLUMNS);
			return new Texture({
				source: base.source,
				frame: new Rectangle(
					col * ANIMAL_FRAME_SIZE,
					row * ANIMAL_FRAME_SIZE,
					ANIMAL_FRAME_SIZE,
					ANIMAL_FRAME_SIZE,
				),
			});
		});
	}
	return animals;
}

export async function loadTiles(): Promise<GameAssets["tiles"]> {
	const sources = new Map<string, Texture>();
	for (const def of ALL_TILES) {
		if (sources.has(def.image)) continue;
		sources.set(def.image, await loadTexture(def.image as AssetPath));
	}

	const tiles: Record<string, Texture> = {};
	for (const def of ALL_TILES) {
		const base = sources.get(def.image);
		if (!base) continue;
		tiles[def.id] = new Texture({
			source: base.source,
			frame: new Rectangle(
				def.col * TILE_SIZE,
				def.row * TILE_SIZE,
				TILE_SIZE,
				TILE_SIZE,
			),
		});
	}
	return tiles as GameAssets["tiles"];
}

export async function loadTrees(): Promise<GameAssets["trees"]> {
	const large = await loadTexture(ASSETS.trees.large);
	const base = await loadTexture(ASSETS.trees.small);
	const small = [1, 2].map(
		(col) =>
			new Texture({
				source: base.source,
				frame: new Rectangle(
					col * SMALL_TREE_WIDTH,
					0,
					SMALL_TREE_WIDTH,
					SMALL_TREE_HEIGHT,
				),
			}),
	);

	return { large, small };
}

export async function loadProps(): Promise<GameAssets["props"]> {
	const bridgeWood = await loadTexture(ASSETS.props.bridgeWood);
	return { bridgeWood };
}

export async function loadAssets(): Promise<GameAssets> {
	const [player, playerActions, animals, tiles, trees, props] =
		await Promise.all([
			loadPlayer(),
			loadPlayerActions(),
			loadAnimals(),
			loadTiles(),
			loadTrees(),
			loadProps(),
		]);
	return { player, playerActions, animals, tiles, trees, props };
}
