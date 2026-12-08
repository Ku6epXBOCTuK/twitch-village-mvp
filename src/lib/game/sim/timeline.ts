import type { With, World } from "miniplex";
import type { Entity, TimelineState } from "./types.js";

export type TimelineEntity = With<Entity, "timeline">;

export function findTimeline(world: World<Entity>): TimelineEntity | undefined {
	for (const entity of world.with("timeline")) return entity;
	return undefined;
}

export function findSpotlightTimeline(
	world: World<Entity>,
	hasSpotlight: (definition: TimelineState["definitionId"]) => boolean,
): TimelineEntity | undefined {
	for (const entity of world.with("timeline")) {
		if (hasSpotlight(entity.timeline.definitionId)) return entity;
	}
	return undefined;
}

export function clearTimelines(world: World<Entity>): void {
	for (const entity of [...world.with("timeline")]) world.remove(entity);
}
