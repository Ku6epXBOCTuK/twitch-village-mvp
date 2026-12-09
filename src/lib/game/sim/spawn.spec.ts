import { describe, expect, it } from "vitest";
import { ENTITY_BASE_SIZE } from "#lib/domain/catalog.js";
import { makeGameRuntime } from "../testing.js";
import { ANIMAL_SCALE } from "./animals.js";
import { VIEWER_WIDTH } from "./config.js";
import { spawnAnimal, spawnViewer } from "./spawn.js";

const identity = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 0,
};

describe("spawn geometry", () => {
	it("applies viewer_scale only to viewers", () => {
		const ctx = makeGameRuntime([], { settings: { viewerScale: 3 } });
		const viewer = spawnViewer(ctx, identity);
		const chicken = spawnAnimal(ctx, "chicken");

		expect(viewer.scale).toBe(3);
		expect(viewer.size.width).toBe(VIEWER_WIDTH * 3);
		expect(chicken.scale).toBe(ANIMAL_SCALE);
		expect(chicken.size.width).toBe(ENTITY_BASE_SIZE);
	});
});
