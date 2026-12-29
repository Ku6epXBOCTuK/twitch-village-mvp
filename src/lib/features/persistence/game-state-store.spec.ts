import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { describe, expect, it, vi } from "vitest";
import {
	defaultPersistedState,
	type PersistedState,
} from "#lib/domain/persisted-state.js";
import type { ViewerData } from "#lib/domain/viewer-record.js";
import { type Failure, storageUnavailable } from "#lib/failure.js";
import { GameStateStore } from "./game-state-store.js";

const data: ViewerData = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
};

const state = (
	viewers: ViewerData[] = [],
	current: "summer" | "winter" = "summer",
): PersistedState => ({
	...defaultPersistedState(),
	season: { current },
	viewers,
});

const loadFailure: Failure = storageUnavailable("load");
const ok = (value: PersistedState = state()) =>
	okAsync<PersistedState, Failure>(value);

describe("GameStateStore", () => {
	it("does not write before the initial load finished", async () => {
		let release: (value: PersistedState) => void = () => {};
		const load = vi.fn(() =>
			ResultAsync.fromPromise(
				new Promise<PersistedState>((resolve) => {
					release = resolve;
				}),
				() => loadFailure,
			),
		);
		const save = vi.fn(() => ok());
		const store = new GameStateStore({ load, save });

		store.upsert([data]);
		const pending = store.flush();
		await Promise.resolve();
		expect(save).not.toHaveBeenCalled();

		release(state());
		await pending;
		expect(save).toHaveBeenCalledTimes(1);
		expect(save).toHaveBeenCalledWith(
			expect.objectContaining({
				viewers: [data],
				season: { current: "summer" },
			}),
			expect.any(String),
		);
		expect(store.hasPending()).toBe(false);
	});

	it("reads the storage once for repeated loads", async () => {
		const load = vi.fn(() => ok(state([data], "winter")));
		const store = new GameStateStore({ load, save: vi.fn(() => ok()) });

		const [a, b] = await Promise.all([store.load(), store.load()]);

		expect(load).toHaveBeenCalledTimes(1);
		expect(a.isOk() ? a.value : null).toEqual(b.isOk() ? b.value : null);
	});

	it("retries a failed load on the next call", async () => {
		let attempt = 0;
		const load = vi.fn(() =>
			attempt++ === 0 ? errAsync<PersistedState, Failure>(loadFailure) : ok(),
		);
		const store = new GameStateStore({ load, save: vi.fn(() => ok()) });

		const first = await store.load();
		const second = await store.load();

		expect(first.isErr()).toBe(true);
		expect(second.isOk() ? second.value : null).toEqual(state());
		expect(load).toHaveBeenCalledTimes(2);
	});

	it("writes the whole state snapshot in one flush", async () => {
		const second: ViewerData = {
			...data,
			userId: "u2",
			user: "bob",
			login: "bob",
		};
		const save = vi.fn(() => ok());
		const store = new GameStateStore({
			load: () => ok(state([data], "winter")),
			save,
		});

		await store.load();
		store.upsert([second]);
		store.setSeason({ current: "summer" });
		await store.flush();

		expect(save).toHaveBeenCalledWith(
			{
				version: 1,
				season: { current: "summer" },
				viewers: [data, second],
			},
			expect.any(String),
		);
		expect(store.hasPending()).toBe(false);
	});

	it("returns flushed data from get after a successful flush", async () => {
		const updated: ViewerData = {
			...data,
			state: { version: 1, job: "chop" },
		};
		const store = new GameStateStore({
			load: () => ok(state([data])),
			save: () => ok(state([updated])),
		});

		await store.load();
		store.upsert([updated]);
		await store.flush();

		expect(store.get("u1")).toEqual(updated);
		expect(store.hasPending()).toBe(false);
	});

	it("sends a profile-only update without dropping stored state", async () => {
		const withState: ViewerData = {
			...data,
			state: { version: 1, job: "chop" },
		};
		const updated: ViewerData = { ...data, user: "alice2" };
		const save = vi.fn(() => ok(state([{ ...withState, ...updated }])));
		const store = new GameStateStore({
			load: () => ok(state([withState])),
			save,
		});

		await store.load();
		store.upsert([updated]);
		await store.flush();

		expect(save).toHaveBeenCalledWith(
			expect.objectContaining({
				viewers: [{ ...updated, state: { version: 1, job: "chop" } }],
			}),
			expect.any(String),
		);
		expect(store.get("u1")?.state).toEqual({ version: 1, job: "chop" });
	});

	it("keeps pending state and the write id after a failed flush", async () => {
		const save = vi
			.fn()
			.mockImplementationOnce(() =>
				errAsync<PersistedState, Failure>(storageUnavailable("save")),
			)
			.mockImplementation(() => ok());
		const store = new GameStateStore({ load: () => ok(), save });

		store.setSeason({ current: "winter" });
		expect((await store.flush()).isErr()).toBe(true);
		expect(store.hasPending()).toBe(true);
		expect((await store.flush()).isOk()).toBe(true);
		expect(save).toHaveBeenCalledTimes(2);
		expect(save.mock.calls[0]?.[1]).toBe(save.mock.calls[1]?.[1]);
		expect(store.hasPending()).toBe(false);
	});

	it("keeps a change added while a flush is in flight", async () => {
		let release: (value: PersistedState) => void = () => {};
		let started: () => void = () => {};
		const called = new Promise<void>((resolve) => {
			started = resolve;
		});
		const save = vi.fn(() => {
			started();
			return ResultAsync.fromPromise(
				new Promise<PersistedState>((resolve) => {
					release = resolve;
				}),
				() => storageUnavailable("save"),
			);
		});
		const store = new GameStateStore({ load: () => ok(), save });

		store.upsert([data]);
		const first = store.flush();
		await called;
		store.upsert([{ ...data, user: "alice2" }]);
		release(state());
		await first;

		expect(store.hasPending()).toBe(true);
		expect(save).toHaveBeenCalledTimes(1);
		expect(store.get("u1")?.user).toBe("alice2");
	});

	it("saves the loaded season when only viewers change", async () => {
		const save = vi.fn(() => ok());
		const store = new GameStateStore({
			load: () => ok(state([], "winter")),
			save,
		});

		await store.load();
		store.upsert([data]);
		await store.flush();

		expect(save).toHaveBeenCalledWith(
			expect.objectContaining({
				season: { current: "winter" },
				viewers: [data],
			}),
			expect.any(String),
		);
	});

	it("marks the loaded state for one authoritative flush to prune AFK profiles", async () => {
		const save = vi.fn(() => ok());
		const store = new GameStateStore({ load: () => ok(state([data])), save });

		await store.load();
		expect(store.hasPending()).toBe(true);
		await store.flush();
		expect(save).toHaveBeenCalledTimes(1);
		expect(store.hasPending()).toBe(false);

		await store.load();
		expect(store.hasPending()).toBe(false);
	});
});
