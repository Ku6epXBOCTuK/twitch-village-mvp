import { describe, expect, it } from "vitest";
import { ANIMAL_FRAME_SIZE, ANIMAL_SCALE } from "./animals.js";
import { VIEWER_HEIGHT, VIEWER_WIDTH } from "./config.js";
import {
	animalBody,
	physicalSizeOf,
	viewerBody,
	walkExtent,
} from "./geometry.js";
import { makeEntity } from "../testing.js";
import type { Entity } from "./types.js";

type Assert<T extends true> = T;

export type EntityHasNoPresentation = Assert<
	Extract<keyof Entity, "sprite" | "view"> extends never ? true : false
>;

describe("entity geometry", () => {
	it("derives the viewer size from its scale", () => {
		expect(viewerBody(3)).toEqual({
			size: { width: VIEWER_WIDTH * 3, height: VIEWER_HEIGHT * 3 },
			scale: 3,
		});
	});

	it("keeps animal geometry independent of the viewer scale", () => {
		expect(animalBody("chicken")).toEqual({
			size: { width: ANIMAL_FRAME_SIZE, height: ANIMAL_FRAME_SIZE },
			scale: ANIMAL_SCALE,
		});
	});

	it("reads the physical size from the entity kind and its own scale", () => {
		const viewer = makeEntity({
			viewer: { userId: "u1", user: "alice", login: "alice", lastSeen: 0 },
			scale: 3,
		});
		const chicken = makeEntity({ animal: "chicken", scale: ANIMAL_SCALE });

		expect(physicalSizeOf(viewer)).toEqual({
			width: VIEWER_WIDTH * 3,
			height: VIEWER_HEIGHT * 3,
		});
		expect(physicalSizeOf(chicken)).toEqual({
			width: ANIMAL_FRAME_SIZE,
			height: ANIMAL_FRAME_SIZE,
		});
	});

	it("computes the walk extent from the entity size", () => {
		expect(walkExtent({ size: { width: 60, height: 40 } })).toBe(30);
	});
});
