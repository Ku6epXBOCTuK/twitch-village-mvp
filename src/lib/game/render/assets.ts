import { Assets, Rectangle, Texture } from "pixi.js";
import { ASSETS, type AssetPath } from "#lib/assets/manifest.js";
import {
	ANIMAL_FRAMES,
	ANIMAL_SHEETS,
	PLAYER_SHEET,
	type PlayerAction,
	type PlayerClip,
} from "#lib/assets/sheets.js";
import { asset } from "$app/paths";
import { ANIMAL_KINDS, type AnimalKind } from "../sim/animals.js";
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

async function loadComposedPlayer(): Promise<Texture> {
	const paths = [PLAYER_SHEET.path, ...PLAYER_SHEET.layers];
	const bitmaps = await Promise.all(
		paths.map(async (path) => {
			const response = await fetch(asset(path));
			if (!response.ok) throw new Error(`Failed to load asset: ${path}`);
			return createImageBitmap(await response.blob());
		}),
	);
	const first = bitmaps[0];
	if (!first) throw new Error("Player layers are empty");
	const canvas = document.createElement("canvas");
	canvas.width = first.width;
	canvas.height = first.height;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("2D canvas context unavailable");
	for (const bitmap of bitmaps) {
		ctx.drawImage(bitmap, 0, 0);
		bitmap.close();
	}
	const texture = Texture.from(canvas);
	texture.source.scaleMode = "nearest";
	return texture;
}

function playerFrame(col: number, row: number): Rectangle {
	return new Rectangle(
		col * PLAYER_SHEET.stride + PLAYER_SHEET.inset,
		row * PLAYER_SHEET.stride + PLAYER_SHEET.inset,
		PLAYER_SHEET.frameSize,
		PLAYER_SHEET.frameSize,
	);
}

export async function loadPlayer(): Promise<GameAssets["player"]> {
	const base = await loadComposedPlayer();

	const clips = {} as Record<PlayerClip, Texture[]>;
	for (const clip of Object.keys(PLAYER_SHEET.clips) as PlayerClip[]) {
		clips[clip] = PLAYER_SHEET.clips[clip].map((frame) => {
			const col = frame % PLAYER_SHEET.columns;
			const row = Math.floor(frame / PLAYER_SHEET.columns);
			return new Texture({ source: base.source, frame: playerFrame(col, row) });
		});
	}
	return clips;
}

export async function loadPlayerActions(): Promise<
	GameAssets["playerActions"]
> {
	const base = await loadComposedPlayer();

	const clips = {} as Record<PlayerAction, Texture[]>;
	for (const clip of Object.keys(PLAYER_SHEET.actionClips) as PlayerAction[]) {
		clips[clip] = PLAYER_SHEET.actionClips[clip].map((frame) => {
			const col = frame % PLAYER_SHEET.columns;
			const row = Math.floor(frame / PLAYER_SHEET.columns);
			return new Texture({ source: base.source, frame: playerFrame(col, row) });
		});
	}
	return clips;
}

export async function loadAnimals(): Promise<GameAssets["animals"]> {
	const animals = {} as GameAssets["animals"];
	for (const kind of ANIMAL_KINDS) {
		const base = await loadTexture(ANIMAL_SHEETS[kind].path);
		const origin = ANIMAL_SHEETS[kind].origin;
		animals[kind] = Array.from({ length: ANIMAL_FRAMES.count }, (_, frame) => {
			const col = frame % ANIMAL_FRAMES.columns;
			const row = Math.floor(frame / ANIMAL_FRAMES.columns);
			return new Texture({
				source: base.source,
				frame: new Rectangle(
					origin.x + col * ANIMAL_FRAMES.size,
					origin.y + row * ANIMAL_FRAMES.size,
					ANIMAL_FRAMES.size,
					ANIMAL_FRAMES.size,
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
	const largeSheet = await loadTexture(ASSETS.trees.large);
	const large = new Texture({
		source: largeSheet.source,
		frame: new Rectangle(64, 0, 64, 80),
	});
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
