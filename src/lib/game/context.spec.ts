import { describe, expect, it } from "vitest";
import { createGameContext } from "./context.js";
import { defaultSettings } from "./settings.js";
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

	it("merges partial settings with the defaults", () => {
		const ctx = createGameContext({
			screen: { width: 800, height: 600 },
			settings: { viewerScale: 3, camera: { slot: 9 } },
			profiles: { upsert: () => {} },
			level: makeGameLevel(),
			measureText: () => ({ width: 0, height: 0 }),
		});

		expect(ctx.settings.viewerScale).toBe(3);
		expect(ctx.settings.camera.slot).toBe(9);
		expect(ctx.settings.camera.curve).toBe(defaultSettings().camera.curve);
	});
});
