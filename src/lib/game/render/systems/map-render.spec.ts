import { Container, Sprite, Texture } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import type { PlaceKind } from "#lib/domain/catalog.js";
import { buildLevel } from "../../sim/level.js";
import { generatePlaces } from "../../sim/places.js";
import {
	createDefaultTerrain,
	type TerrainGrid,
	TILE_SIZE,
} from "../../sim/tiles/index.js";
import type { Position } from "../../sim/types.js";
import { makeGameAssets, makeGameRuntime } from "../../testing.js";
import type { GameAssets } from "../assets.js";
import { createRenderContext } from "../render-context.js";
import { createMapRenderSystem } from "./map-render.js";

interface RenderCall {
	container: Container;
	target: unknown;
	clearColor: unknown;
}

interface ContextOptions {
	positions?: Partial<Record<PlaceKind, readonly Position[]>>;
	trees?: GameAssets["trees"];
	props?: Partial<GameAssets["props"]>;
}

function makeProps(overrides: Partial<GameAssets["props"]> = {}) {
	return {
		bridgeWood: Texture.EMPTY,
		well: Texture.EMPTY,
		farmSoil: Texture.EMPTY,
		ore: [Texture.EMPTY],
		fireplace: Texture.EMPTY,
		...overrides,
	};
}

function context(terrain: TerrainGrid, options: ContextOptions = {}) {
	const tileCounts: number[] = [];
	const render = vi.fn((...args: unknown[]) => {
		const call = args[0] as { container: Container };
		tileCounts.push(call.container.children.length);
	});
	const places = generatePlaces(terrain, { x: 0, y: 0 }, options.positions);
	const ctx = createRenderContext(
		makeGameRuntime([], {
			level: buildLevel({ terrain, places }),
		}),
		{
			app: { stage: new Container(), renderer: { render } },
			assets: makeGameAssets({
				tiles: new Proxy(
					{},
					{ get: () => Texture.EMPTY },
				) as GameAssets["tiles"],
				trees: options.trees ?? {
					large: Texture.EMPTY,
					small: [Texture.EMPTY],
				},
				props: makeProps(options.props),
			}),
		},
	);
	return { ctx, render, tileCounts };
}

function spritesIn(container: Container): Sprite[] {
	const sprites: Sprite[] = [];
	for (const child of container.children) {
		if (child instanceof Sprite) sprites.push(child);
		else sprites.push(...spritesIn(child));
	}
	return sprites;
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
		expect(options.container.children).toHaveLength(0);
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
			props: { well: Texture.WHITE },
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
			props: { fireplace: Texture.WHITE },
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
			props: { fireplace: Texture.WHITE },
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
			trees: { large: treeTexture, small: [] },
			props: { farmSoil: soilTexture, ore: [oreTexture] },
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

	it("releases the baked texture on dispose", () => {
		const { ctx } = context(createDefaultTerrain());
		const system = createMapRenderSystem(ctx);
		const texture = (ctx.render.layers.world.children[0] as Sprite).texture;

		system.dispose?.();

		expect(texture.destroyed).toBe(true);
	});
});
