import { errAsync, okAsync } from "neverthrow";
import { expect, test, vi } from "vitest";
import {
	defaultPersistedState,
	type PersistedState,
} from "#lib/domain/persisted-state.js";
import { type Failure, storageUnavailable } from "#lib/failure.js";
import { GameStateStore } from "#lib/features/persistence/game-state-store.js";
import { createProfileSync } from "./profile-sync.js";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const loadFailure: Failure = storageUnavailable("load");

const data = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
};

const state = (viewers = [data]): PersistedState => ({
	...defaultPersistedState(),
	viewers,
});

function makeStore(load: GameStateStore["load"]) {
	return new GameStateStore({
		load,
		save: () => okAsync<PersistedState, Failure>(state()),
	});
}

test("a permanent failure stops retries", async () => {
	const denial: Failure = { code: "auth.unauthorized" };
	const load = vi.fn(() => errAsync<PersistedState, Failure>(denial));
	const onFailure = vi.fn();
	const sync = createProfileSync({
		store: makeStore(load),
		spawn: () => {},
		onFailure,
	});

	sync.start();
	await flush();
	sync.tick(2);
	await flush();

	expect(onFailure).toHaveBeenCalledWith(denial);
	expect(load).toHaveBeenCalledTimes(1);
	sync.dispose();
});

test("dispose stops retries", async () => {
	const load = vi.fn(() => errAsync<PersistedState, Failure>(loadFailure));
	const sync = createProfileSync({
		store: makeStore(load),
		spawn: () => {},
	});

	sync.start();
	await flush();
	sync.dispose();
	sync.tick(2);
	await flush();

	expect(load).toHaveBeenCalledTimes(1);
});

test("dispose flushes pending changes before the initial load", async () => {
	const save = vi.fn(() => okAsync<PersistedState, Failure>(state()));
	const store = new GameStateStore({ load: () => okAsync(state()), save });
	store.upsert([data]);
	const sync = createProfileSync({ store, spawn: () => {} });

	sync.dispose();
	await flush();

	expect(save).toHaveBeenCalledTimes(1);
});

test("throttles pending flushes to the configured interval", async () => {
	const save = vi.fn(() => okAsync<PersistedState, Failure>(state()));
	const store = new GameStateStore({ load: () => okAsync(state()), save });
	const sync = createProfileSync({
		store,
		spawn: () => {},
		flushIntervalMs: 5_000,
	});

	sync.start();
	await flush();
	expect(save).toHaveBeenCalledTimes(1);
	sync.tick(5);
	await flush();
	save.mockClear();

	store.upsert([{ ...data, user: "alice2" }]);
	sync.tick(0.1);
	await flush();
	expect(save).toHaveBeenCalledTimes(1);

	store.upsert([{ ...data, user: "alice3" }]);
	sync.tick(1);
	await flush();
	expect(save).toHaveBeenCalledTimes(1);

	sync.tick(4);
	await flush();
	expect(save).toHaveBeenCalledTimes(2);
	sync.dispose();
});

test("applies a loaded state once and does not reapply it on later flushes", async () => {
	const load = vi.fn(() => okAsync<PersistedState, Failure>(state()));
	const save = vi.fn(() => okAsync<PersistedState, Failure>(state()));
	const spawn = vi.fn();
	const onLoaded = vi.fn();
	const store = new GameStateStore({ load, save });
	const sync = createProfileSync({
		store,
		spawn,
		onLoaded,
		flushIntervalMs: 0,
	});

	sync.start();
	await flush();
	expect(spawn).toHaveBeenCalledTimes(1);
	expect(onLoaded).toHaveBeenCalledTimes(1);

	store.setSeason({ current: "winter" });
	sync.tick(0.1);
	await flush();

	expect(save).toHaveBeenCalledTimes(2);
	expect(spawn).toHaveBeenCalledTimes(1);
	expect(onLoaded).toHaveBeenCalledTimes(1);
	sync.dispose();
});

test("flushes pending changes on dispose", async () => {
	const save = vi.fn(() => okAsync<PersistedState, Failure>(state()));
	const store = new GameStateStore({ load: () => okAsync(state()), save });
	const sync = createProfileSync({
		store,
		spawn: () => {},
		flushIntervalMs: 60_000,
	});

	sync.start();
	await flush();
	expect(save).toHaveBeenCalledTimes(1);
	sync.tick(60);
	await flush();
	save.mockClear();

	store.upsert([{ ...data, user: "alice2" }]);
	sync.tick(0.1);
	await flush();
	expect(save).toHaveBeenCalledTimes(1);

	store.upsert([{ ...data, user: "alice3" }]);
	sync.tick(1);
	await flush();
	expect(save).toHaveBeenCalledTimes(1);

	sync.dispose();
	await flush();
	expect(save).toHaveBeenCalledTimes(2);
});
