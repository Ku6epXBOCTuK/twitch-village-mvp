import { describe, expect, it } from "vitest";
import { FX_IDS } from "../runtime/visual-command.js";
import { CAMPFIRE_FX, PLACE_FX } from "./catalog.js";
import { fxModules } from "./fx/catalog.js";

describe("effect catalog", () => {
	it("uses only registered pixelfx ids", () => {
		for (const fx of Object.values(PLACE_FX)) {
			if (fx) expect(fxModules[fx]).toBeDefined();
		}
		expect(FX_IDS).toContain(CAMPFIRE_FX);
	});
});
