import { DEFAULT_SEASON, type Season } from "#lib/domain/season.js";
import type { World } from "miniplex";
import type { Entity, SeasonEntity } from "./types.js";

export function findSeason(world: World<Entity>): SeasonEntity | undefined {
	for (const entity of world.with("season")) return entity;
	return undefined;
}

export function ensureSeason(world: World<Entity>): SeasonEntity {
	return (
		findSeason(world) ?? world.add({ season: { current: DEFAULT_SEASON } })
	);
}

export function setSeason(world: World<Entity>, season: Season): void {
	ensureSeason(world).season.current = season;
}
