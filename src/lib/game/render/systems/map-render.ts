import { Container, RenderTexture, Sprite } from "pixi.js";
import type { Season } from "#lib/domain/season.js";
import { CAMPFIRE_FX, PLACE_FX } from "../../effects/catalog.js";
import { ensureSeason } from "../../sim/season.js";
import { autotile, TILE_SIZE } from "../../sim/tiles/index.js";
import type { Position } from "../../sim/types.js";
import type { GameVisual } from "../assets.js";
import type { RenderSystemFactory, System } from "./types.js";

export const createMapRenderSystem: RenderSystemFactory = (ctx) => {
	const grid = ctx.game.level.terrain;
	const tiles = autotile(grid);
	const seasonState = ensureSeason(ctx.game.world).season;

	const texture = RenderTexture.create({
		width: grid.width * TILE_SIZE,
		height: grid.height * TILE_SIZE,
		resolution: 1,
	});
	texture.source.scaleMode = "nearest";

	let bakedMap: Sprite | null = null;
	let placeLayer: Container | null = null;

	const bake = (season: Season) => {
		const tileLayer = new Container();
		for (let y = 0; y < grid.height; y++) {
			for (let x = 0; x < grid.width; x++) {
				const tile = tiles[y * grid.width + x];
				const sprite = new Sprite(ctx.render.assets.tiles[season][tile.tile]);
				sprite.position.set(x * TILE_SIZE, y * TILE_SIZE);
				tileLayer.addChild(sprite);
			}
		}

		ctx.render.app.renderer.render({
			container: tileLayer,
			target: texture,
			clear: true,
			clearColor: [0, 0, 0, 0],
		});
		tileLayer.destroy({ children: true });

		if (!bakedMap) {
			bakedMap = new Sprite(texture);
			ctx.render.layers.world.addChildAt(bakedMap, 0);
		}
	};

	const placeProp = (
		visuals: readonly GameVisual[],
		place: {
			readonly position: Position;
			readonly variant: number;
			readonly scale: number;
		},
	) => {
		if (visuals.length === 0) return;
		const visual = visuals[place.variant % visuals.length];
		const sprite = new Sprite(visual.texture);
		sprite.anchor.set(0.5, 1);
		sprite.position.set(place.position.x, place.position.y);
		sprite.scale.set(place.scale * visual.scale);
		sprite.zIndex = place.position.y;
		sprite.roundPixels = true;
		placeLayer?.addChild(sprite);
	};

	const rebuildPlaces = (season: Season) => {
		placeLayer?.destroy({ children: true });
		placeLayer = new Container();
		for (const place of ctx.game.level.places) {
			placeProp(ctx.render.assets.visuals[season][place.kind], place);
		}
		placeLayer.sortChildren();
		ctx.render.layers.world.addChildAt(placeLayer, 1);
	};

	const spawnPlaceFx = () => {
		for (const place of ctx.game.level.places) {
			const fx = PLACE_FX[place.kind];
			if (fx) ctx.render.effects.playAt(fx, place.position);
		}
	};

	const applySeason = (season: Season) => {
		bake(season);
		rebuildPlaces(season);
		ctx.render.effects.stop(CAMPFIRE_FX);
		if (season !== "winter") spawnPlaceFx();
	};

	let currentSeason = seasonState.current;
	applySeason(currentSeason);

	const system: System = () => {
		if (seasonState.current === currentSeason) return;
		currentSeason = seasonState.current;
		applySeason(currentSeason);
	};

	system.dispose = () => {
		bakedMap?.destroy();
		texture.destroy(true);
		placeLayer?.destroy({ children: true });
	};

	return system;
};
