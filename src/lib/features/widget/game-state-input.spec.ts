import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { gameStateSaveInput } from "./game-state-input.js";

const viewer = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_700_000_000_000,
};

const state = {
	version: 1,
	season: { current: "winter" },
	viewers: [viewer],
};

describe("gameStateSaveInput", () => {
	it("rejects a client-supplied channel", () => {
		const result = v.safeParse(gameStateSaveInput, {
			...state,
			channel: "other",
			writeId: "write-1",
		});
		expect(result.success).toBe(false);
	});

	it("rejects a client-supplied revision", () => {
		const result = v.safeParse(gameStateSaveInput, {
			...state,
			viewers: [{ ...viewer, revision: 1_700_000_000_000 }],
			writeId: "write-1",
		});
		expect(result.success).toBe(false);
	});

	it("requires a write id", () => {
		const result = v.safeParse(gameStateSaveInput, state);
		expect(result.success).toBe(false);
	});

	it("rejects an unsupported season", () => {
		const result = v.safeParse(gameStateSaveInput, {
			...state,
			season: { current: "autumn" },
			writeId: "write-1",
		});
		expect(result.success).toBe(false);
	});

	it("accepts validated game state", () => {
		const result = v.safeParse(gameStateSaveInput, {
			...state,
			writeId: "write-1",
		});
		expect(result.success).toBe(true);
	});
});
