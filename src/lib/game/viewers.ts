import type { With, World } from "miniplex";
import type { Entity } from "./types.js";

export function findViewer(
	world: World<Entity>,
	userId: string,
): With<Entity, "viewer"> | undefined {
	for (const entity of world.with("viewer")) {
		if (entity.viewer.userId === userId) return entity;
	}
	return undefined;
}
