import * as v from "valibot";
import { describe, expect, it } from "vitest";
import {
	defaultPersistedState,
	parsePersistedState,
	persistedStateContentKey,
	persistedStateInputSchema,
	persistedStateSchema,
	PERSISTED_STATE_VERSION,
} from "./persisted-state.js";

const viewer = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
};

describe("persisted state contract", () => {
	it("builds the default state with the default season and no viewers", () => {
		expect(defaultPersistedState()).toEqual({
			version: PERSISTED_STATE_VERSION,
			season: { current: "summer" },
			viewers: [],
		});
	});

	it("stores the whole season state object", () => {
		const state = {
			version: PERSISTED_STATE_VERSION,
			season: { current: "winter" },
			viewers: [viewer],
		};
		expect(v.safeParse(persistedStateSchema, state).success).toBe(true);
		expect(parsePersistedState(state)).toEqual(state);
	});

	it("rejects an unsupported season", () => {
		expect(
			v.safeParse(persistedStateInputSchema, {
				version: PERSISTED_STATE_VERSION,
				season: { current: "autumn" },
				viewers: [],
			}).success,
		).toBe(false);
	});

	it("rejects an unsupported version", () => {
		expect(
			parsePersistedState({
				version: PERSISTED_STATE_VERSION + 1,
				season: { current: "winter" },
				viewers: [],
			}),
		).toBeNull();
	});

	it("rejects a client-supplied revision and unknown fields", () => {
		expect(
			v.safeParse(persistedStateInputSchema, {
				version: PERSISTED_STATE_VERSION,
				season: { current: "winter" },
				viewers: [{ ...viewer, revision: 1 }],
			}).success,
		).toBe(false);
		expect(
			v.safeParse(persistedStateInputSchema, {
				...defaultPersistedState(),
				channel: "other",
			}).success,
		).toBe(false);
	});

	it("changes the content key with the season and with viewer state", () => {
		const base = defaultPersistedState();
		const winter = { ...base, season: { current: "winter" as const } };
		const withJob = {
			...base,
			viewers: [
				{ ...viewer, state: { version: 1 as const, job: "chop" as const } },
			],
		};
		expect(persistedStateContentKey(base)).not.toBe(
			persistedStateContentKey(winter),
		);
		expect(persistedStateContentKey(base)).not.toBe(
			persistedStateContentKey(withJob),
		);
	});
});
