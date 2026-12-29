import { Assets, Rectangle, Texture } from "pixi.js";
import { type AssetPath, PLACE_FRAME_PATHS } from "#lib/assets/manifest.js";
import {
	ANIMAL_FRAMES,
	ANIMAL_SHEETS,
	PLAYER_LAYER_PATHS,
	PLAYER_SHEET,
	PLAYER_VIEWS,
	type PlayerView,
	playerClips,
} from "#lib/assets/sheets.js";
import {
	getPlaceVisualSpec,
	type VisualCrop,
	VISUAL_IDS,
} from "#lib/assets/visuals.js";
import {
	WINTER_DECOR_LANDMARKS,
	WINTER_FIELD_DECOR_FRAMES,
	WINTER_TREE_DECOR_FRAMES,
} from "#lib/assets/winter-decor.js";
import type { PlaceKind } from "#lib/domain/catalog.js";
import { type Season, SEASONS } from "#lib/domain/season.js";
import { PLAYER_ACTION_IDS, type PlayerAction } from "#lib/domain/work.js";
import { invariant } from "#lib/invariant.js";
import { asset } from "$app/paths";
import { ANIMAL_KINDS, type AnimalKind } from "../sim/animals.js";
import { ALL_TILES, TILE_SIZE, type TileId } from "../sim/tiles/index.js";
import { getTileVisual } from "#lib/assets/tile-visuals.js";

export interface PlayerTextures {
	idle: Texture[];
	walk: Texture[];
	actions: Record<PlayerAction, Texture[]>;
}

export interface GameVisual {
	readonly texture: Texture;
	readonly scale: number;
}

export interface WinterDecorAssets {
	readonly tree: readonly GameVisual[];
	readonly scatter: readonly GameVisual[];
	readonly landmarks: readonly GameVisual[];
}

export interface GameAssets {
	player: Record<PlayerView, PlayerTextures>;
	animals: Record<AnimalKind, Texture[]>;
	tiles: Record<Season, Record<TileId, Texture>>;
	visuals: Record<Season, Record<PlaceKind, readonly GameVisual[]>>;
	winterDecor: WinterDecorAssets;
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
	invariant(response.ok, `Failed to load asset: ${path}`);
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
	invariant(first, "Player layers are empty");
	const createCanvas = () => {
		const canvas = document.createElement("canvas");
		canvas.width = first.width;
		canvas.height = first.height;
		return canvas;
	};
	const draw = (canvas: HTMLCanvasElement, order: readonly AssetPath[]) => {
		const ctx = canvas.getContext("2d");
		invariant(ctx, "2D canvas context unavailable");
		for (const path of order) {
			const bitmap = bitmaps.get(path);
			invariant(bitmap, `Failed to load asset: ${path}`);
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
				PLAYER_ACTION_IDS.map((action) => {
					const clip = clips.actions[action];
					return [
						action,
						texturesFrom(clip.tools ? tooled : plain, clip.frames),
					];
				}),
			) as Record<PlayerAction, Texture[]>;
			return [
				view,
				{
					idle: texturesFrom(plain, clips.idle),
					walk: texturesFrom(plain, clips.walk),
					actions,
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
	const paths = new Set<AssetPath>();
	for (const season of SEASONS) {
		for (const def of ALL_TILES) paths.add(getTileVisual(def.id, season).image);
	}
	const sources = new Map(
		await Promise.all(
			[...paths].map(
				async (path): Promise<[AssetPath, Texture]> => [
					path,
					await loadTexture(path),
				],
			),
		),
	);

	const result = {} as GameAssets["tiles"];
	for (const season of SEASONS) {
		const tiles: Record<string, Texture> = {};
		for (const def of ALL_TILES) {
			const visual = getTileVisual(def.id, season);
			const base = sources.get(visual.image);
			invariant(base, `Failed to load asset: ${visual.image}`);
			tiles[def.id] = new Texture({
				source: base.source,
				frame: new Rectangle(
					visual.col * TILE_SIZE,
					visual.row * TILE_SIZE,
					TILE_SIZE,
					TILE_SIZE,
				),
			});
		}
		result[season] = tiles as Record<TileId, Texture>;
	}
	return result;
}

export async function loadVisuals(): Promise<GameAssets["visuals"]> {
	const sources = new Map(
		await Promise.all(
			PLACE_FRAME_PATHS.map(
				async (path): Promise<[AssetPath, Texture]> => [
					path,
					await loadTexture(path),
				],
			),
		),
	);
	const result = {} as GameAssets["visuals"];
	for (const season of SEASONS) {
		const visuals = {} as Record<PlaceKind, readonly GameVisual[]>;
		for (const id of VISUAL_IDS) {
			visuals[id] = getPlaceVisualSpec(season, id).frames.map((frame) => {
				const base = sources.get(frame.path);
				invariant(base, `Failed to load asset: ${frame.path}`);
				const texture =
					"width" in frame
						? new Texture({
								source: base.source,
								frame: new Rectangle(
									frame.x,
									frame.y,
									frame.width,
									frame.height,
								),
							})
						: base;
				return {
					texture,
					scale: "width" in frame ? frame.scale : 1,
				};
			});
		}
		result[season] = visuals;
	}
	return result;
}

async function loadWinterDecor(): Promise<WinterDecorAssets> {
	const frames = [...WINTER_FIELD_DECOR_FRAMES, ...WINTER_DECOR_LANDMARKS];
	const paths = new Set(frames.map((frame) => frame.path));
	const sources = new Map(
		await Promise.all(
			[...paths].map(
				async (path): Promise<[AssetPath, Texture]> => [
					path,
					await loadTexture(path),
				],
			),
		),
	);
	const load = (list: readonly VisualCrop[]): readonly GameVisual[] =>
		list.map((frame) => {
			const base = sources.get(frame.path);
			invariant(base, `Failed to load asset: ${frame.path}`);
			return {
				texture: new Texture({
					source: base.source,
					frame: new Rectangle(frame.x, frame.y, frame.width, frame.height),
				}),
				scale: frame.scale,
			};
		});
	return {
		tree: load(WINTER_TREE_DECOR_FRAMES),
		scatter: load(WINTER_FIELD_DECOR_FRAMES),
		landmarks: load(WINTER_DECOR_LANDMARKS),
	};
}

export async function loadAssets(): Promise<GameAssets> {
	const [player, animals, tiles, visuals, winterDecor] = await Promise.all([
		loadPlayerTextures(),
		loadAnimals(),
		loadTiles(),
		loadVisuals(),
		loadWinterDecor(),
	]);
	return { player, animals, tiles, visuals, winterDecor };
}
