import { Container, Sprite, Texture } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import {
	createDefaultTerrain,
	type TerrainGrid,
	TILE_SIZE,
} from "../../sim/tiles/index.js";
import type { ResourceSourceInstance } from "../../sim/types.js";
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
	resourceSources?: readonly ResourceSourceInstance[];
	wellTexture?: Texture;
}

function context(terrain: TerrainGrid, options: ContextOptions = {}) {
	const tileCounts: number[] = [];
	const render = vi.fn((...args: unknown[]) => {
		const call = args[0] as { container: Container };
		tileCounts.push(call.container.children.length);
	});
	const ctx = createRenderContext(
		makeGameRuntime([], {
			level: {
				terrain,
				forest: [],
				resourceSources: options.resourceSources ?? [],
				restSources: [],
			},
		}),
		{
			app: { stage: new Container(), renderer: { render } },
			assets: makeGameAssets({
				tiles: new Proxy(
					{},
					{ get: () => Texture.EMPTY },
				) as GameAssets["tiles"],
				props: {
					bridgeWood: Texture.EMPTY,
					well: options.wellTexture ?? Texture.EMPTY,
				},
			}),
		},
	);
	return { ctx, render, tileCounts };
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

	it("renders a well sprite at every well source", () => {
		const position = { x: 123, y: 456 };
		const { ctx } = context(createDefaultTerrain(), {
			resourceSources: [
				{
					id: "well:test",
					kind: "well",
					position,
					yields: [{ resource: "bucket_of_water", extractionCost: 0 }],
				},
			],
			wellTexture: Texture.WHITE,
		});

		const system = createMapRenderSystem(ctx);
		const propsLayer = ctx.render.layers.world.children[2] as Container;
		const well = propsLayer.children.find(
			(child) => child.x === position.x && child.y === position.y,
		) as Sprite;

		expect(well).toBeInstanceOf(Sprite);
		expect(well.texture).toBe(Texture.WHITE);
		expect(well.anchor.x).toBe(0.5);
		expect(well.anchor.y).toBe(1);

		system.dispose?.();
		expect(well.destroyed).toBe(true);
	});

	it("releases the baked texture on dispose", () => {
		const { ctx } = context(createDefaultTerrain());
		const system = createMapRenderSystem(ctx);
		const texture = (ctx.render.layers.world.children[0] as Sprite).texture;

		system.dispose?.();

		expect(texture.destroyed).toBe(true);
	});
});
