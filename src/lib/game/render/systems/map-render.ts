import { Container, RenderTexture, Sprite, type Texture } from "pixi.js";
import { FISHING_POINTS } from "../../sim/config.js";
import { autotile, TILE_SIZE } from "../../sim/tiles/index.js";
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

	const forestLayer = new Container();
	forestLayer.sortableChildren = false;
	for (const tree of ctx.game.level.forest) {
		const texture =
			tree.kind === "large"
				? ctx.render.assets.trees.large
				: ctx.render.assets.trees.small[tree.frame];
		const sprite = new Sprite(texture);
		sprite.anchor.set(0.5, 1);
		sprite.position.set(tree.x, tree.y);
		sprite.scale.set(tree.scale);
		sprite.zIndex = tree.y;
		sprite.roundPixels = true;
		forestLayer.addChild(sprite);
	}
	forestLayer.sortChildren();
	ctx.render.layers.world.addChildAt(forestLayer, 1);

	const propsLayer = new Container();
	const placeProp = (texture: Texture, x: number, y: number) => {
		const sprite = new Sprite(texture);
		sprite.anchor.set(0.5, 1);
		sprite.position.set(x, y);
		sprite.roundPixels = true;
		propsLayer.addChild(sprite);
	};
	for (const point of FISHING_POINTS) {
		placeProp(ctx.render.assets.props.bridgeWood, point.x, point.y);
	}
	for (const source of ctx.game.level.resourceSources) {
		if (source.kind === "well") {
			placeProp(
				ctx.render.assets.props.well,
				source.position.x,
				source.position.y,
			);
		}
	}
	ctx.render.layers.world.addChildAt(propsLayer, 2);

	const system: System = () => {};

	system.dispose = () => {
		bakedMap.destroy();
		texture.destroy(true);
		forestLayer.destroy({ children: true });
		propsLayer.destroy({ children: true });
	};

	return system;
};
