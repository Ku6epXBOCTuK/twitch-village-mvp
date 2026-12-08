import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { viewersSaveInput } from "./viewers-input.js";

const viewer = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_700_000_000_000,
};

describe("viewersSaveInput", () => {
	it("rejects a client-supplied channel", () => {
		const result = v.safeParse(viewersSaveInput, {
			channel: "other",
			writeId: "write-1",
			viewers: [],
		});
		expect(result.success).toBe(false);
	});

	it("rejects a client-supplied revision", () => {
		const result = v.safeParse(viewersSaveInput, {
			writeId: "write-1",
			viewers: [{ ...viewer, revision: 1_700_000_000_000 }],
		});
		expect(result.success).toBe(false);
	});

	it("requires a write id", () => {
		const result = v.safeParse(viewersSaveInput, { viewers: [viewer] });
		expect(result.success).toBe(false);
	});

	it("accepts validated viewer data", () => {
		const result = v.safeParse(viewersSaveInput, {
			writeId: "write-1",
			viewers: [viewer],
		});
		expect(result.success).toBe(true);
	});
});
