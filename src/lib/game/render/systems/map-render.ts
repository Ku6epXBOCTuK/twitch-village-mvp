import { Container, RenderTexture, Sprite, type Texture } from "pixi.js";
import { autotile, TILE_SIZE } from "../../sim/tiles/index.js";
import type { Position, WorkSurfaceKind } from "../../sim/types.js";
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

	const surfaceTextures: Record<WorkSurfaceKind, Texture[]> = {
		tree: [ctx.render.assets.trees.large, ...ctx.render.assets.trees.small],
		quarry: ctx.render.assets.props.ore,
		bed: [ctx.render.assets.props.farmSoil],
		fishing_spot: [ctx.render.assets.props.bridgeWood],
	};
	const surfaceLayer = new Container();
	for (const surface of ctx.game.level.surfaces) {
		const textures = surfaceTextures[surface.kind];
		const sprite = new Sprite(textures[surface.variant % textures.length]);
		sprite.anchor.set(0.5, 1);
		sprite.position.set(surface.position.x, surface.position.y);
		sprite.scale.set(surface.scale);
		sprite.zIndex = surface.position.y;
		sprite.roundPixels = true;
		surfaceLayer.addChild(sprite);
	}
	surfaceLayer.sortChildren();
	ctx.render.layers.world.addChildAt(surfaceLayer, 1);

	const propsLayer = new Container();
	const placeProp = (texture: Texture, position: Position) => {
		const sprite = new Sprite(texture);
		sprite.anchor.set(0.5, 1);
		sprite.position.set(position.x, position.y);
		sprite.roundPixels = true;
		propsLayer.addChild(sprite);
	};
	for (const source of ctx.game.level.resourceSources) {
		if (source.kind === "well") {
			placeProp(ctx.render.assets.props.well, source.position);
		}
	}
	for (const station of ctx.game.level.cookingStations) {
		placeProp(ctx.render.assets.props.fireplace, station.position);
	}
	ctx.render.layers.world.addChildAt(propsLayer, 2);

	const system: System = () => {};

	system.dispose = () => {
		bakedMap.destroy();
		texture.destroy(true);
		surfaceLayer.destroy({ children: true });
		propsLayer.destroy({ children: true });
	};

	return system;
};
