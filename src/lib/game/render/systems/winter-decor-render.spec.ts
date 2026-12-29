import { Container, Sprite, Texture } from "pixi.js";
import { describe, expect, it } from "vitest";
import { CAMPFIRE_POSITION, MAP_BORDER_PX } from "../../sim/config.js";
import { createLevel } from "../../sim/level.js";
import { setSeason } from "../../sim/season.js";
import { makeGameRuntime } from "../../sim/testing.js";
import {
	createDefaultTerrain,
	createRng,
	TILE_SIZE,
} from "../../sim/tiles/index.js";
import type { GameVisual } from "../assets.js";
import { makeGameAssets, makeRenderContext } from "../testing.js";
import {
	createWinterDecorRenderSystem,
	generateTreeDecor,
	generateWinterDecor,
} from "./winter-decor-render.js";

function visual(texture: Texture, scale = 1): GameVisual {
	return { texture, scale };
}

function decorSprites(container: Container, texture: Texture): Sprite[] {
	const sprites: Sprite[] = [];
	for (const child of container.children) {
		if (child instanceof Sprite) {
			if (child.texture === texture) sprites.push(child);
		} else {
			sprites.push(...decorSprites(child, texture));
		}
	}
	return sprites;
}

describe("winter decor", () => {
	it("clusters tree decorations around the campfire tree", () => {
		const terrain = createDefaultTerrain();
		const decor = [visual(Texture.WHITE, 2)];
		const placements = generateTreeDecor(
			CAMPFIRE_POSITION,
			decor,
			[],
			terrain,
			createRng(42),
		);

		expect(placements.length).toBeGreaterThan(20);
		for (const item of placements) {
			const dx = item.position.x - CAMPFIRE_POSITION.x;
			const dy = (item.position.y - CAMPFIRE_POSITION.y) / 0.65;
			const radius = Math.hypot(dx, dy);
			expect(radius).toBeGreaterThanOrEqual(48);
			expect(radius).toBeLessThanOrEqual(176);
			const cellX = Math.floor(item.position.x / TILE_SIZE);
			const cellY = Math.floor(item.position.y / TILE_SIZE);
			expect(terrain.cells[cellY * terrain.width + cellX]).not.toBe("water");
		}
	});

	it("keeps field scatter deterministic outside excluded zones and water", () => {
		const terrain = createDefaultTerrain();
		const origin = { x: MAP_BORDER_PX, y: MAP_BORDER_PX };
		const decor = [visual(Texture.WHITE, 2)];
		const excluded = [{ position: CAMPFIRE_POSITION, radius: 190 }];
		const first = generateWinterDecor(
			terrain,
			origin,
			decor,
			[],
			excluded,
			createRng(42),
		);
		const second = generateWinterDecor(
			terrain,
			origin,
			decor,
			[],
			excluded,
			createRng(42),
		);

		expect(first.length).toBeGreaterThan(10);
		expect(first).toEqual(second);
		for (const item of first) {
			expect(
				Math.hypot(
					item.position.x - CAMPFIRE_POSITION.x,
					item.position.y - CAMPFIRE_POSITION.y,
				),
			).toBeGreaterThanOrEqual(190);
			const cellX = Math.floor(item.position.x / TILE_SIZE);
			const cellY = Math.floor(item.position.y / TILE_SIZE);
			expect(terrain.cells[cellY * terrain.width + cellX]).not.toBe("water");
		}
	});

	it("shows tree and field decorations only during winter", () => {
		const treeTexture = new Texture({ source: Texture.WHITE.source });
		const ctx = makeRenderContext([], {
			game: makeGameRuntime([], {
				level: createLevel(createDefaultTerrain(), {
					x: MAP_BORDER_PX,
					y: MAP_BORDER_PX,
				}),
			}),
			assets: makeGameAssets({
				winterDecor: {
					tree: [visual(treeTexture, 2)],
					scatter: [visual(treeTexture, 2)],
					landmarks: [visual(treeTexture, 2)],
				},
			}),
		});
		const system = createWinterDecorRenderSystem(ctx);
		const layer = ctx.render.layers.world.children.at(-1) as Container;
		const sprites = decorSprites(layer, treeTexture);

		expect(layer.visible).toBe(false);
		expect(sprites.length).toBeGreaterThan(30);
		expect(sprites[0]?.anchor.x).toBe(0.5);
		expect(sprites[0]?.anchor.y).toBe(1);

		setSeason(ctx.game.world, "winter");
		system(0);
		expect(layer.visible).toBe(true);

		setSeason(ctx.game.world, "summer");
		system(0);
		expect(layer.visible).toBe(false);

		system.dispose?.();
		expect(layer.destroyed).toBe(true);
	});
});
