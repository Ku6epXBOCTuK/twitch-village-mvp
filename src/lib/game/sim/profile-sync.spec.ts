import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { expect, test, vi } from "vitest";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import { type Failure, storageUnavailable } from "#lib/failure.js";
import { ViewerStore } from "#lib/features/persistence/viewer-store.js";
import { createProfileSync } from "./profile-sync.js";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const loadFailure: Failure = storageUnavailable("load");

const data = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
};

const record: ViewerRecord = { ...data, revision: 1 };

function makeStore(load: ViewerStore["load"]) {
	return new ViewerStore({
		load,
		save: () => okAsync<ViewerRecord[], Failure>([]),
	});
}

test("a late successful load after dispose is not applied", async () => {
	let release: (value: ViewerRecord[]) => void = () => {};
	const store = makeStore(() =>
		ResultAsync.fromPromise(
			new Promise<ViewerRecord[]>((resolve) => {
				release = resolve;
			}),
			() => loadFailure,
		),
	);
	const spawn = vi.fn();
	const sync = createProfileSync({ store, spawn });

	sync.start();
	sync.dispose();
	release([record]);
	await flush();

	expect(spawn).not.toHaveBeenCalled();
});

test("a permanent failure stops retries", async () => {
	const denial: Failure = { code: "auth.unauthorized" };
	const load = vi.fn(() => errAsync<ViewerRecord[], Failure>(denial));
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
	const load = vi.fn(() => errAsync<ViewerRecord[], Failure>(loadFailure));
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
	const save = vi.fn(() => okAsync<ViewerRecord[], Failure>([]));
	const store = new ViewerStore({ load: () => okAsync([record]), save });
	store.upsert([data]);
	const sync = createProfileSync({ store, spawn: () => {} });

	sync.dispose();
	await flush();

	expect(save).toHaveBeenCalledTimes(1);
});

test("throttles pending flushes to the configured interval", async () => {
	const save = vi.fn(() => okAsync<ViewerRecord[], Failure>([]));
	const store = new ViewerStore({ load: () => okAsync([record]), save });
	const sync = createProfileSync({
		store,
		spawn: () => {},
		flushIntervalMs: 5_000,
	});

	sync.start();
	await flush();
	expect(save).not.toHaveBeenCalled();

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

test("flushes pending changes on dispose", async () => {
	const save = vi.fn(() => okAsync<ViewerRecord[], Failure>([]));
	const store = new ViewerStore({ load: () => okAsync([record]), save });
	const sync = createProfileSync({
		store,
		spawn: () => {},
		flushIntervalMs: 60_000,
	});

	sync.start();
	await flush();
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
