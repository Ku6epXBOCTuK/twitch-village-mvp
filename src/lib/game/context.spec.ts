import { describe, expect, it } from "vitest";
import { createGameContext } from "./context.js";
import { makeGameLevel } from "./testing.js";

describe("createGameContext", () => {
	it("keeps the injected level instead of creating terrain", () => {
		const level = makeGameLevel();
		const ctx = createGameContext({
			screen: { width: 800, height: 600 },
			profiles: { upsert: () => {} },
			level,
			measureText: () => ({ width: 0, height: 0 }),
		});

		expect(ctx.level).toBe(level);
		expect(ctx.level.terrain).toBe(level.terrain);
	});
});
