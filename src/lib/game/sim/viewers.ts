import type { World } from "miniplex";
import type { Entity, ViewerEntity } from "./types.js";

export function findViewer(
	world: World<Entity>,
	userId: string,
): ViewerEntity | undefined {
	for (const entity of world.with("viewer", "position", "scale", "walker")) {
		if (entity.viewer.userId === userId) return entity;
	}
	return undefined;
}
