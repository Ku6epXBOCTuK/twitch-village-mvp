import { describe, expect, it } from "vitest";
import { JOB_KINDS } from "./jobs.js";
import { parseViewerState } from "./viewer-state.js";

describe("job registry", () => {
	it("parses saved viewer state for every job", () => {
		for (const job of JOB_KINDS) {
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
