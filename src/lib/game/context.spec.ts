import { okAsync } from "neverthrow";
import { describe, expect, it } from "vitest";
import { ViewerStore } from "#lib/features/persistence/viewer-store.js";
import { createGameContext } from "./context.js";
import { makeGameLevel } from "./testing.js";

describe("createGameContext", () => {
	it("keeps the injected level instead of creating terrain", () => {
		const level = makeGameLevel();
		const ctx = createGameContext({
			screen: { width: 800, height: 600 },
			viewerStore: new ViewerStore({
				load: () => okAsync([]),
				save: () => okAsync(undefined),
			}),
			level,
			measureText: () => ({ width: 0, height: 0 }),
		});

		expect(ctx.level).toBe(level);
		expect(ctx.level.terrain).toBe(level.terrain);
	});
});
