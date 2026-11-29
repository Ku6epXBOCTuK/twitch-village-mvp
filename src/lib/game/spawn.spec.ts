import { describe, expect, it } from "vitest";
import { ANIMAL_FRAME_SIZE, ANIMAL_SCALE } from "./animals.js";
import { VIEWER_WIDTH } from "./config.js";
import { defaultSettings } from "./settings.js";
import { spawnAnimal, spawnViewer } from "./spawn.js";
import { makeGameContext } from "./testing.js";

const identity = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 0,
};

describe("spawn geometry", () => {
	it("applies viewer_scale only to viewers", () => {
		const ctx = makeGameContext([], {
			settings: { ...defaultSettings(), viewerScale: 3 },
		});
		const viewer = spawnViewer(ctx, identity);
		const chicken = spawnAnimal(ctx, "chicken");

		expect(viewer.scale).toBe(3);
		expect(viewer.size.width).toBe(VIEWER_WIDTH * 3);
		expect(chicken.scale).toBe(ANIMAL_SCALE);
		expect(chicken.size.width).toBe(ANIMAL_FRAME_SIZE);
	});
});
