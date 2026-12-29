import { Container, Sprite } from "pixi.js";
import { CAMPFIRE_POSITION, MAP_BORDER_PX } from "../../sim/config.js";
import { ensureSeason } from "../../sim/season.js";
import {
	createRng,
	TILE_SIZE,
	type TerrainGrid,
	type TerrainId,
} from "../../sim/tiles/index.js";
import { scatter, type PlacementArea } from "../../sim/tiles/placement.js";
import type { Position } from "../../sim/types.js";
import type { GameVisual } from "../assets.js";
import type { RenderSystemFactory, System } from "./types.js";

const DECOR_SEED = 0x57696e74;
const LANDMARK_CHANCE = 0.06;
const TREE_DECOR_COUNT = 28;
const TREE_INNER_RADIUS = 48;
const TREE_OUTER_RADIUS = 176;
const TREE_Y_SQUASH = 0.65;
const TREE_FIELD_CLEARANCE = 190;
const PLACE_CLEARANCE = 72;

const DECOR_AREA: PlacementArea = {
	origin: { x: 0, y: 0 },
	columns: 13,
	rows: 8,
	step: 12 * TILE_SIZE,
	jitter: 3 * TILE_SIZE,
	skipChance: 0.55,
};

export interface WinterDecorPlacement {
	readonly position: Position;
	readonly visual: GameVisual;
}

export interface ExcludedZone {
	readonly position: Position;
	readonly radius: number;
}

function isBlocked(
	position: Position,
	terrain: TerrainGrid,
	excluded: readonly ExcludedZone[],
): boolean {
	const cellX = Math.floor(position.x / TILE_SIZE);
	const cellY = Math.floor(position.y / TILE_SIZE);
	if (
		cellX < 0 ||
		cellX >= terrain.width ||
		cellY < 0 ||
		cellY >= terrain.height
	) {
		return true;
	}
	const cell: TerrainId | undefined =
		terrain.cells[cellY * terrain.width + cellX];
	if (cell === "water") return true;
	return excluded.some(
		(zone) =>
			Math.hypot(zone.position.x - position.x, zone.position.y - position.y) <
			zone.radius,
	);
}

function pickVisual(
	visuals: readonly GameVisual[],
	rng: () => number,
): GameVisual | undefined {
	return visuals[Math.floor(rng() * visuals.length)];
}

export function generateTreeDecor(
	center: Position,
	visuals: readonly GameVisual[],
	excluded: readonly ExcludedZone[],
	terrain: TerrainGrid,
	rng: () => number = createRng(DECOR_SEED),
	count = TREE_DECOR_COUNT,
): readonly WinterDecorPlacement[] {
	if (visuals.length === 0) return [];
	const placements: WinterDecorPlacement[] = [];
	for (let i = 0; i < count; i++) {
		const angle = rng() * Math.PI * 2;
		const radius = Math.sqrt(
			TREE_INNER_RADIUS ** 2 +
				rng() * (TREE_OUTER_RADIUS ** 2 - TREE_INNER_RADIUS ** 2),
		);
		const position = {
			x: center.x + Math.cos(angle) * radius,
			y: center.y + Math.sin(angle) * radius * TREE_Y_SQUASH,
		};
		const visual = pickVisual(visuals, rng);
		if (visual && !isBlocked(position, terrain, excluded)) {
			placements.push({ position, visual });
		}
	}
	return placements;
}

export function generateWinterDecor(
	terrain: TerrainGrid,
	origin: Position,
	scatterVisuals: readonly GameVisual[],
	landmarkVisuals: readonly GameVisual[],
	excluded: readonly ExcludedZone[],
	rng: () => number = createRng(DECOR_SEED),
): readonly WinterDecorPlacement[] {
	if (scatterVisuals.length === 0) return [];
	const placements: WinterDecorPlacement[] = [];
	for (const position of scatter(DECOR_AREA, origin, rng, terrain, terrain)) {
		if (isBlocked(position, terrain, excluded)) continue;
		const useLandmark = landmarkVisuals.length > 0 && rng() < LANDMARK_CHANCE;
		const visual = pickVisual(
			useLandmark ? landmarkVisuals : scatterVisuals,
			rng,
		);
		if (visual) placements.push({ position, visual });
	}
	return placements;
}

export const createWinterDecorRenderSystem: RenderSystemFactory = (ctx) => {
	const seasonState = ensureSeason(ctx.game.world).season;
	const { winterDecor } = ctx.render.assets;
	const placeZones = ctx.game.level.places.map((place) => ({
		position: place.position,
		radius: PLACE_CLEARANCE,
	}));
	const fieldZones = [
		...placeZones,
		{ position: CAMPFIRE_POSITION, radius: TREE_FIELD_CLEARANCE },
	];
	const placements = [
		...generateTreeDecor(
			CAMPFIRE_POSITION,
			winterDecor.tree,
			placeZones,
			ctx.game.level.terrain,
		),
		...generateWinterDecor(
			ctx.game.level.terrain,
			{ x: MAP_BORDER_PX, y: MAP_BORDER_PX },
			winterDecor.scatter,
			winterDecor.landmarks,
			fieldZones,
		),
	];

	const layer = new Container();
	layer.sortableChildren = true;
	for (const { position, visual } of placements) {
		const sprite = new Sprite(visual.texture);
		sprite.anchor.set(0.5, 1);
		sprite.position.set(position.x, position.y);
		sprite.scale.set(visual.scale);
		sprite.zIndex = position.y;
		sprite.roundPixels = true;
		layer.addChild(sprite);
	}
	layer.visible = seasonState.current === "winter";
	ctx.render.layers.world.addChild(layer);

	let currentSeason = seasonState.current;
	const system: System = () => {
		if (seasonState.current === currentSeason) return;
		currentSeason = seasonState.current;
		layer.visible = currentSeason === "winter";
	};
	system.dispose = () => {
		layer.destroy({ children: true });
	};
	return system;
};
