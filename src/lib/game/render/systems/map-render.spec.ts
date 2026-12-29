import { Container, Sprite, Texture } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import type { PlaceKind } from "#lib/domain/catalog.js";
import type { Season } from "#lib/domain/season.js";
import type { TileId } from "#lib/domain/tiles.js";
import { CAMPFIRE_FX } from "../../effects/catalog.js";
import type { EffectRunner } from "../../effects/types.js";
import { buildLevel } from "../../sim/level.js";
import { generatePlaces } from "../../sim/places.js";
import { setSeason } from "../../sim/season.js";
import {
	ALL_TILES,
	createDefaultTerrain,
	type TerrainGrid,
	TILE_SIZE,
} from "../../sim/tiles/index.js";
import type { Position } from "../../sim/types.js";
import { makeGameAssets, makeGameRuntime } from "../../testing.js";
import { makeRenderContext } from "../testing.js";
import type { GameVisual } from "../assets.js";
import { createMapRenderSystem } from "./map-render.js";

interface RenderCall {
	container: Container;
	target: unknown;
	clearColor: unknown;
}

interface ContextOptions {
	positions?: Partial<Record<PlaceKind, readonly Position[]>>;
	visuals?: Partial<Record<PlaceKind, readonly GameVisual[]>>;
	winterVisuals?: Partial<Record<PlaceKind, readonly GameVisual[]>>;
	tiles?: Partial<Record<Season, Texture>>;
	effects?: EffectRunner;
}

function context(terrain: TerrainGrid, options: ContextOptions = {}) {
	const tileCounts: number[] = [];
	const tileTextures: Texture[] = [];
	const render = vi.fn((...args: unknown[]) => {
		const call = args[0] as { container: Container };
		tileCounts.push(call.container.children.length);
		const first = call.container.children[0] as Sprite | undefined;
		if (first) tileTextures.push(first.texture);
	});
	const places = generatePlaces(terrain, { x: 0, y: 0 }, options.positions);
	const tileOverrides = (
		season: Season,
	): Partial<Record<TileId, Texture>> | undefined => {
		const texture = options.tiles?.[season];
		return texture
			? (Object.fromEntries(
					ALL_TILES.map((def) => [def.id, texture]),
				) as Record<TileId, Texture>)
			: undefined;
	};
	const ctx = makeRenderContext([], {
		game: makeGameRuntime([], {
			level: buildLevel({ terrain, places }),
		}),
		app: { stage: new Container(), renderer: { render } },
		assets: makeGameAssets({
			tiles: {
				summer: tileOverrides("summer"),
				winter: tileOverrides("winter"),
			},
			visuals: {
				summer: options.visuals,
				winter: options.winterVisuals,
			},
		}),
		...(options.effects ? { effects: options.effects } : {}),
	});
	return { ctx, render, tileCounts, tileTextures };
}

function spritesIn(container: Container): Sprite[] {
	const sprites: Sprite[] = [];
	for (const child of container.children) {
		if (child instanceof Sprite) sprites.push(child);
		else sprites.push(...spritesIn(child));
	}
	return sprites;
}

function visual(texture: Texture, scale = 1): GameVisual {
	return { texture, scale };
}

describe("map render", () => {
	it("bakes the level grid into a single nearest-filtered sprite", () => {
		const terrain = createDefaultTerrain();
		const { ctx, render, tileCounts } = context(terrain);

		const system = createMapRenderSystem(ctx);

		expect(render).toHaveBeenCalledTimes(1);
		const options = render.mock.calls[0]?.[0] as RenderCall;
		expect(tileCounts).toEqual([terrain.width * terrain.height]);
		expect(options.clearColor).toEqual([0, 0, 0, 0]);
		const baked = ctx.render.layers.world.children[0] as Sprite;
		expect(baked).toBeInstanceOf(Sprite);
		expect(baked.texture).toBe(options.target);
		expect(baked.texture.width).toBe(terrain.width * TILE_SIZE);
		expect(baked.texture.height).toBe(terrain.height * TILE_SIZE);
		expect(baked.texture.source.scaleMode).toBe("nearest");
		expect(ctx.render.layers.world.children[0]).toBeInstanceOf(Sprite);
		expect(ctx.render.layers.world.children[1]).toBeInstanceOf(Container);

		system.dispose?.();
	});

	it("uses the injected grid instead of generating another map", () => {
		const terrain: TerrainGrid = {
			width: 4,
			height: 4,
			cells: Array.from({ length: 16 }, () => "grass"),
		};
		const { ctx, tileCounts } = context(terrain);

		const system = createMapRenderSystem(ctx);

		const baked = ctx.render.layers.world.children[0] as Sprite;
		expect(tileCounts).toEqual([terrain.width * terrain.height]);
		expect(baked.texture.width).toBe(4 * TILE_SIZE);
		expect(baked.texture.height).toBe(4 * TILE_SIZE);

		system.dispose?.();
	});

	it("renders a well sprite at every well place", () => {
		const position = { x: 123, y: 456 };
		const { ctx } = context(createDefaultTerrain(), {
			positions: { well: [position] },
			visuals: { well: [visual(Texture.WHITE)] },
		});

		const system = createMapRenderSystem(ctx);
		const well = spritesIn(ctx.render.layers.world).find(
			(child) => child.x === position.x && child.y === position.y,
		);

		expect(well?.texture).toBe(Texture.WHITE);
		expect(well?.anchor.x).toBe(0.5);
		expect(well?.anchor.y).toBe(1);

		system.dispose?.();
		expect(well?.destroyed).toBe(true);
	});

	it("renders a fireplace sprite at every kitchen place", () => {
		const position = { x: 123, y: 456 };
		const { ctx } = context(createDefaultTerrain(), {
			positions: { kitchen: [position] },
			visuals: { kitchen: [visual(Texture.WHITE)] },
		});

		const system = createMapRenderSystem(ctx);
		const fireplace = spritesIn(ctx.render.layers.world).find(
			(child) => child.x === position.x && child.y === position.y,
		);

		expect(fireplace?.texture).toBe(Texture.WHITE);
		expect(fireplace?.anchor.x).toBe(0.5);
		expect(fireplace?.anchor.y).toBe(1);

		system.dispose?.();
		expect(fireplace?.destroyed).toBe(true);
	});

	it("renders every place of the same kind from level data", () => {
		const first = { x: 123, y: 456 };
		const second = { x: 789, y: 12 };
		const { ctx } = context(createDefaultTerrain(), {
			positions: { kitchen: [first, second] },
			visuals: { kitchen: [visual(Texture.WHITE)] },
		});

		const system = createMapRenderSystem(ctx);
		const fireplaces = spritesIn(ctx.render.layers.world).filter(
			(sprite) => sprite.texture === Texture.WHITE,
		);

		expect(fireplaces.map((sprite) => ({ x: sprite.x, y: sprite.y }))).toEqual([
			second,
			first,
		]);

		system.dispose?.();
	});

	it("renders a sprite for every work surface", () => {
		const treeTexture = new Texture({ source: Texture.WHITE.source });
		const oreTexture = new Texture({ source: Texture.WHITE.source });
		const soilTexture = new Texture({ source: Texture.WHITE.source });
		const tree = { x: 100, y: 200 };
		const ore = { x: 300, y: 400 };
		const bed = { x: 500, y: 600 };
		const { ctx } = context(createDefaultTerrain(), {
			positions: { tree: [tree], quarry: [ore], bed: [bed] },
			visuals: {
				tree: [visual(treeTexture)],
				quarry: [visual(oreTexture)],
				bed: [visual(soilTexture)],
			},
		});

		const system = createMapRenderSystem(ctx);
		const sprites = spritesIn(ctx.render.layers.world);
		const at = (position: { x: number; y: number }) =>
			sprites.find((child) => child.x === position.x && child.y === position.y);

		const treeSprite = at(tree);
		expect(treeSprite?.texture).toBe(treeTexture);
		const oreSprite = at(ore);
		expect(oreSprite?.texture).toBe(oreTexture);
		expect(oreSprite?.scale.x).toBe(3);
		const bedSprite = at(bed);
		expect(bedSprite?.texture).toBe(soilTexture);
		expect(bedSprite?.scale.x).toBe(4);

		system.dispose?.();
		expect(treeSprite?.destroyed).toBe(true);
		expect(oreSprite?.destroyed).toBe(true);
		expect(bedSprite?.destroyed).toBe(true);
	});

	it("replaces terrain and campfire visuals on a season switch", () => {
		const summerTile = new Texture({ source: Texture.WHITE.source });
		const winterTile = new Texture({ source: Texture.WHITE.source });
		const treeTexture = new Texture({ source: Texture.WHITE.source });
		const position = { x: 123, y: 456 };
		const { ctx, tileTextures } = context(createDefaultTerrain(), {
			positions: { campfire: [position] },
			tiles: { summer: summerTile, winter: winterTile },
			visuals: { campfire: [] },
			winterVisuals: { campfire: [visual(treeTexture, 2)] },
		});

		const system = createMapRenderSystem(ctx);
		const at = () =>
			spritesIn(ctx.render.layers.world).find(
				(child) => child.x === position.x && child.y === position.y,
			);
		expect(at()).toBeUndefined();
		expect(tileTextures).toEqual([summerTile]);

		setSeason(ctx.game.world, "winter");
		system(0);
		const tree = at();
		expect(tree?.texture).toBe(treeTexture);
		expect(tree?.scale.x).toBe(2);
		expect(tileTextures).toEqual([summerTile, winterTile]);

		setSeason(ctx.game.world, "summer");
		system(0);
		expect(at()).toBeUndefined();
		expect(tileTextures).toEqual([summerTile, winterTile, summerTile]);

		system.dispose?.();
	});

	it("stops the campfire fx in winter and restores it in summer", () => {
		const position = { x: 123, y: 456 };
		const playAt = vi.fn();
		const stop = vi.fn();
		const { ctx } = context(createDefaultTerrain(), {
			positions: { campfire: [position] },
			effects: {
				playAt,
				stop,
				update: () => {},
				dispose: () => {},
			},
		});

		const system = createMapRenderSystem(ctx);
		expect(playAt).toHaveBeenCalledWith(CAMPFIRE_FX, position);
		playAt.mockClear();

		setSeason(ctx.game.world, "winter");
		system(0);
		expect(stop).toHaveBeenCalledWith(CAMPFIRE_FX);
		expect(playAt).not.toHaveBeenCalled();

		setSeason(ctx.game.world, "summer");
		system(0);
		expect(playAt).toHaveBeenCalledWith(CAMPFIRE_FX, position);

		system.dispose?.();
	});

	it("releases the baked texture on dispose", () => {
		const { ctx } = context(createDefaultTerrain());
		const system = createMapRenderSystem(ctx);
		const texture = (ctx.render.layers.world.children[0] as Sprite).texture;

		system.dispose?.();

		expect(texture.destroyed).toBe(true);
	});
});
