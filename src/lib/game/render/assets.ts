import { Assets, Rectangle, Texture } from "pixi.js";
import { ASSETS, type AssetPath } from "#lib/assets/manifest.js";
import {
	ANIMAL_FRAMES,
	ANIMAL_SHEETS,
	PLAYER_ACTIONS,
	PLAYER_FISH_PHASES,
	PLAYER_LAYER_PATHS,
	PLAYER_SHEET,
	PLAYER_VIEWS,
	playerClips,
	type PlayerAction,
	type PlayerFishPhase,
	type PlayerView,
} from "#lib/assets/sheets.js";
import { asset } from "$app/paths";
import { ANIMAL_KINDS, type AnimalKind } from "../sim/animals.js";
import { ALL_TILES, TILE_SIZE, type TileId } from "../sim/tiles/index.js";

const SMALL_TREE_WIDTH = 32;
const SMALL_TREE_HEIGHT = 48;

export interface PlayerTextures {
	idle: Texture[];
	walk: Texture[];
	actions: Record<PlayerAction, Texture[]>;
	fish: Record<PlayerFishPhase, Texture[]>;
}

export interface GameAssets {
	player: Record<PlayerView, PlayerTextures>;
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

interface PlayerSources {
	plain: HTMLCanvasElement;
	tooled: HTMLCanvasElement;
}

async function loadBitmap(path: AssetPath): Promise<ImageBitmap> {
	const response = await fetch(asset(path));
	if (!response.ok) throw new Error(`Failed to load asset: ${path}`);
	return createImageBitmap(await response.blob());
}

async function loadPlayerSources(): Promise<PlayerSources> {
	const paths = [
		...new Set([
			...PLAYER_LAYER_PATHS.outfit,
			PLAYER_LAYER_PATHS.underTool,
			PLAYER_LAYER_PATHS.overTool,
		]),
	];
	const bitmaps = new Map(
		await Promise.all(
			paths.map(
				async (path): Promise<[AssetPath, ImageBitmap]> => [
					path,
					await loadBitmap(path),
				],
			),
		),
	);
	const first = bitmaps.get(PLAYER_LAYER_PATHS.outfit[0]);
	if (!first) throw new Error("Player layers are empty");
	const createCanvas = () => {
		const canvas = document.createElement("canvas");
		canvas.width = first.width;
		canvas.height = first.height;
		return canvas;
	};
	const draw = (canvas: HTMLCanvasElement, order: readonly AssetPath[]) => {
		const ctx = canvas.getContext("2d");
		if (!ctx) throw new Error("2D canvas context unavailable");
		for (const path of order) {
			const bitmap = bitmaps.get(path);
			if (!bitmap) throw new Error(`Failed to load asset: ${path}`);
			ctx.drawImage(bitmap, 0, 0);
		}
	};
	const plain = createCanvas();
	const tooled = createCanvas();
	draw(plain, PLAYER_LAYER_PATHS.outfit);
	draw(tooled, [
		PLAYER_LAYER_PATHS.underTool,
		...PLAYER_LAYER_PATHS.outfit,
		PLAYER_LAYER_PATHS.overTool,
	]);
	for (const bitmap of bitmaps.values()) bitmap.close();
	return { plain, tooled };
}

function playerFrame(index: number): Rectangle {
	const col = index % PLAYER_SHEET.columns;
	const row = Math.floor(index / PLAYER_SHEET.columns);
	return new Rectangle(
		col * PLAYER_SHEET.stride + PLAYER_SHEET.inset,
		row * PLAYER_SHEET.stride + PLAYER_SHEET.inset,
		PLAYER_SHEET.frameSize,
		PLAYER_SHEET.frameSize,
	);
}

function texturesFrom(
	source: Texture["source"],
	indices: readonly number[],
): Texture[] {
	return indices.map(
		(index) => new Texture({ source, frame: playerFrame(index) }),
	);
}

async function loadPlayerTextureSources(): Promise<{
	plain: Texture["source"];
	tooled: Texture["source"];
}> {
	const sources = await loadPlayerSources();
	const plain = Texture.from(sources.plain).source;
	const tooled = Texture.from(sources.tooled).source;
	plain.scaleMode = "nearest";
	tooled.scaleMode = "nearest";
	return { plain, tooled };
}

export async function loadPlayerTextures(): Promise<GameAssets["player"]> {
	const { plain, tooled } = await loadPlayerTextureSources();

	return Object.fromEntries(
		(Object.keys(PLAYER_VIEWS) as PlayerView[]).map((view) => {
			const clips = playerClips(view);
			const actions = Object.fromEntries(
				PLAYER_ACTIONS.map((action) => {
					const clip = clips.actions[action];
					return [
						action,
						texturesFrom(clip.tools ? tooled : plain, clip.frames),
					];
				}),
			) as Record<PlayerAction, Texture[]>;
			const fish = Object.fromEntries(
				PLAYER_FISH_PHASES.map((phase) => [
					phase.id,
					texturesFrom(
						PLAYER_SHEET.actionClips.fish.tools ? tooled : plain,
						phase.frames,
					),
				]),
			) as Record<PlayerFishPhase, Texture[]>;
			return [
				view,
				{
					idle: texturesFrom(plain, clips.idle),
					walk: texturesFrom(plain, clips.walk),
					actions,
					fish,
				},
			];
		}),
	) as GameAssets["player"];
}

export async function loadPlayerSheet(): Promise<{
	plain: Texture[];
	tooled: Texture[];
}> {
	const { plain, tooled } = await loadPlayerTextureSources();
	const indices = Array.from(
		{ length: PLAYER_SHEET.rows * PLAYER_SHEET.columns },
		(_, index) => index,
	);
	return {
		plain: texturesFrom(plain, indices),
		tooled: texturesFrom(tooled, indices),
	};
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
	const [player, animals, tiles, trees, props] = await Promise.all([
		loadPlayerTextures(),
		loadAnimals(),
		loadTiles(),
		loadTrees(),
		loadProps(),
	]);
	return { player, animals, tiles, trees, props };
}
