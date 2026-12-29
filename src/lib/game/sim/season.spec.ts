import { describe, expect, it } from "vitest";
import { findSeason, setSeason } from "./season.js";
import { makeGameRuntime } from "./testing.js";

describe("season state", () => {
	it("starts in summer and updates the singleton entity", () => {
		const { world } = makeGameRuntime();

		expect(findSeason(world)?.season.current).toBe("summer");

		setSeason(world, "winter");
		expect(findSeason(world)?.season.current).toBe("winter");

		setSeason(world, "summer");
		expect(findSeason(world)?.season.current).toBe("summer");
		expect([...world.with("season")]).toHaveLength(1);
	});
});
