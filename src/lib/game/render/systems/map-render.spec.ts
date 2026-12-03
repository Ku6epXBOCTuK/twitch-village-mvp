import { Container, Sprite, Texture } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import {
	createDefaultTerrain,
	type TerrainGrid,
	TILE_SIZE,
} from "../../sim/tiles/index.js";
import { makeGameAssets, makeGameRuntime } from "../../testing.js";
import type { GameAssets } from "../assets.js";
import { createRenderContext } from "../render-context.js";
import { createMapRenderSystem } from "./map-render.js";

interface RenderCall {
	container: Container;
	target: unknown;
	clearColor: unknown;
}

function context(terrain: TerrainGrid) {
	const tileCounts: number[] = [];
	const render = vi.fn((...args: unknown[]) => {
		const options = args[0] as { container: Container };
		tileCounts.push(options.container.children.length);
	});
	const ctx = createRenderContext(
		makeGameRuntime([], {
			level: { terrain, forest: [], resourceSources: [], restSources: [] },
		}),
		{
			app: { stage: new Container(), renderer: { render } },
			assets: makeGameAssets({
				tiles: new Proxy(
					{},
					{ get: () => Texture.EMPTY },
				) as GameAssets["tiles"],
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

	it("releases the baked texture on dispose", () => {
		const { ctx } = context(createDefaultTerrain());
		const system = createMapRenderSystem(ctx);
		const texture = (ctx.render.layers.world.children[0] as Sprite).texture;

		system.dispose?.();

		expect(texture.destroyed).toBe(true);
	});
});
