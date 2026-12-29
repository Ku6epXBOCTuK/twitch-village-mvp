import { describe, expect, it } from "vitest";
import { createViewportController } from "../runtime/context.js";
import { createGameRuntime } from "./context.js";
import { defaultSettings, resolveSettings } from "./settings.js";
import { makeGameLevel } from "./testing.js";

describe("createGameRuntime", () => {
	it("keeps the injected level instead of creating terrain", () => {
		const level = makeGameLevel();
		const ctx = createGameRuntime({
			viewport: createViewportController({ width: 800, height: 600 }).view,
			settings: defaultSettings(),
			profiles: { upsert: () => {}, get: () => undefined, prune: () => {} },
			level,
			measureText: () => ({ width: 0, height: 0 }),
		});

		expect(ctx.level).toBe(level);
		expect(ctx.level.terrain).toBe(level.terrain);
	});

	it("merges partial settings with the defaults", () => {
		const overrides = { viewerScale: 3, camera: { slot: 9 } };
		const ctx = createGameRuntime({
			viewport: createViewportController({ width: 800, height: 600 }).view,
			settings: resolveSettings(overrides),
			profiles: { upsert: () => {}, get: () => undefined, prune: () => {} },
			level: makeGameLevel(),
			measureText: () => ({ width: 0, height: 0 }),
		});

		expect(ctx.settings.viewerScale).toBe(overrides.viewerScale);
		expect(ctx.settings.camera.slot).toBe(overrides.camera.slot);
		expect(ctx.settings.camera.curve).toBe(defaultSettings().camera.curve);
	});
});
