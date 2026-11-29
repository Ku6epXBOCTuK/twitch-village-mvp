import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { expect, test, vi } from "vitest";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import {
	type StorageError,
	toStorageError,
} from "#lib/features/persistence/port.js";
import { ViewerStore } from "#lib/features/persistence/viewer-store.js";
import { createProfileSync } from "./profile-sync.js";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const loadError: StorageError = {
	operation: "load",
	cause: new Error("offline"),
};

const record: ViewerRecord = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
	updatedAt: 1,
};

function makeStore(load: ViewerStore["load"]) {
	return new ViewerStore({ load, save: () => okAsync(undefined) });
}

test("a late successful load after dispose is not applied", async () => {
	let release: (value: ViewerRecord[]) => void = () => {};
	const store = makeStore(() =>
		ResultAsync.fromPromise(
			new Promise<ViewerRecord[]>((resolve) => {
				release = resolve;
			}),
			toStorageError("load"),
		),
	);
	const restore = vi.fn();
	const sync = createProfileSync({
		store,
		restore,
		snapshot: () => [record],
		isDirty: () => false,
		markSynced: () => {},
	});

	sync.start();
	sync.dispose();
	release([record]);
	await flush();

	expect(restore).not.toHaveBeenCalled();
});

test("abort stops retries", async () => {
	const load = vi.fn(() => errAsync<ViewerRecord[], StorageError>(loadError));
	const controller = new AbortController();
	const sync = createProfileSync({
		store: makeStore(load),
		restore: () => {},
		snapshot: () => [record],
		isDirty: () => false,
		markSynced: () => {},
		signal: controller.signal,
	});

	sync.start();
	await flush();
	controller.abort();
	sync.tick(2);
	await flush();

	expect(load).toHaveBeenCalledTimes(1);
});
