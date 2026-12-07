import { Container, RenderTexture, Sprite, type Texture } from "pixi.js";
import type { PlaceKind } from "#lib/domain/catalog.js";
import { autotile, TILE_SIZE } from "../../sim/tiles/index.js";
import type { Position } from "../../sim/types.js";
import type { RenderSystemFactory, System } from "./types.js";

export const createMapRenderSystem: RenderSystemFactory = (ctx) => {
	const grid = ctx.game.level.terrain;
	const tiles = autotile(grid);

	const tileLayer = new Container();
	for (let y = 0; y < grid.height; y++) {
		for (let x = 0; x < grid.width; x++) {
			const tile = tiles[y * grid.width + x];
			const sprite = new Sprite(ctx.render.assets.tiles[tile.tile]);
			sprite.position.set(x * TILE_SIZE, y * TILE_SIZE);
			tileLayer.addChild(sprite);
		}
	}

	const texture = RenderTexture.create({
		width: grid.width * TILE_SIZE,
		height: grid.height * TILE_SIZE,
		resolution: 1,
	});
	texture.source.scaleMode = "nearest";
	ctx.render.app.renderer.render({
		container: tileLayer,
		target: texture,
		clear: true,
		clearColor: [0, 0, 0, 0],
	});
	tileLayer.destroy({ children: true });

	const bakedMap = new Sprite(texture);
	ctx.render.layers.world.addChildAt(bakedMap, 0);

	const assets = ctx.render.assets;
	const placeTextures: Record<PlaceKind, readonly Texture[]> = {
		tree: [assets.trees.large, ...assets.trees.small],
		quarry: assets.props.ore,
		bed: [assets.props.farmSoil],
		fishing_spot: [assets.props.bridgeWood],
		well: [assets.props.well],
		river: [],
		campfire: [],
		kitchen: [assets.props.fireplace],
	};
	const placeLayer = new Container();
	const placeProp = (
		textures: readonly Texture[],
		place: {
			readonly position: Position;
			readonly variant: number;
			readonly scale: number;
		},
	) => {
		if (textures.length === 0) return;
		const sprite = new Sprite(textures[place.variant % textures.length]);
		sprite.anchor.set(0.5, 1);
		sprite.position.set(place.position.x, place.position.y);
		sprite.scale.set(place.scale);
		sprite.zIndex = place.position.y;
		sprite.roundPixels = true;
		placeLayer.addChild(sprite);
	};
	for (const place of ctx.game.level.places) {
		placeProp(placeTextures[place.kind], place);
	}
	placeLayer.sortChildren();
	ctx.render.layers.world.addChildAt(placeLayer, 1);

	const system: System = () => {};

	system.dispose = () => {
		bakedMap.destroy();
		texture.destroy(true);
		placeLayer.destroy({ children: true });
	};

	return system;
};
