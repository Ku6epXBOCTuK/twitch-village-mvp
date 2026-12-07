import { describe, expect, it } from "vitest";
import { parseViewerState } from "./viewer-state.js";
import { WORK_KINDS } from "./work.js";

describe("work registry", () => {
	it("parses saved viewer state for every work", () => {
		for (const job of WORK_KINDS) {
			expect(parseViewerState({ version: 1, job })).toEqual({
				version: 1,
				job,
			});
		}
	});

	it("rejects an unknown job from saved state", () => {
		expect(parseViewerState({ version: 1, job: "fly" })).toBeNull();
	});
});
