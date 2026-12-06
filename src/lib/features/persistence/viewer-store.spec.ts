import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { describe, expect, it, vi } from "vitest";
import type { ViewerData, ViewerRecord } from "#lib/domain/viewer-record.js";
import { type StorageError, toStorageError } from "./port.js";
import { ViewerStore } from "./viewer-store.js";

const data: ViewerData = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
};

const record: ViewerRecord = { ...data, revision: 1 };

const storageError: StorageError = {
	operation: "load",
	cause: new Error("offline"),
};

describe("ViewerStore", () => {
	it("does not write before the initial load finished", async () => {
		let release: (value: ViewerRecord[]) => void = () => {};
		const load = vi.fn(() =>
			ResultAsync.fromPromise(
				new Promise<ViewerRecord[]>((resolve) => {
					release = resolve;
				}),
				() => storageError,
			),
		);
		const save = vi.fn(() => okAsync(undefined));
		const store = new ViewerStore({ load, save });

		store.upsert([data]);
		const pending = store.flush();
		await Promise.resolve();
		expect(save).not.toHaveBeenCalled();

		release([]);
		await pending;
		expect(save).toHaveBeenCalledTimes(1);
		expect(store.hasPending()).toBe(false);
	});

	it("reads the storage once for repeated loads", async () => {
		const load = vi.fn(() => okAsync<ViewerRecord[], StorageError>([record]));
		const store = new ViewerStore({ load, save: vi.fn() });

		const [a, b] = await Promise.all([store.load(), store.load()]);

		expect(load).toHaveBeenCalledTimes(1);
		expect(a.isOk() ? a.value : null).toEqual(b.isOk() ? b.value : null);
	});

	it("retries a failed load on the next call", async () => {
		let attempt = 0;
		const load = vi.fn(() =>
			attempt++ === 0
				? errAsync<ViewerRecord[], StorageError>(storageError)
				: okAsync<ViewerRecord[], StorageError>([record]),
		);
		const store = new ViewerStore({
			load,
			save: vi.fn(() => okAsync(undefined)),
		});

		const first = await store.load();
		const second = await store.load();

		expect(first.isErr()).toBe(true);
		expect(second.isOk() ? second.value : null).toEqual([record]);
		expect(load).toHaveBeenCalledTimes(2);
	});

	it("writes every changed viewer in one flush", async () => {
		const second: ViewerData = {
			...data,
			userId: "u2",
			user: "bob",
			login: "bob",
		};
		const save = vi.fn(() => okAsync(undefined));
		const store = new ViewerStore({
			load: () => okAsync([]),
			save,
		});

		store.upsert([data]);
		store.upsert([second]);
		await store.flush();

		expect(save).toHaveBeenCalledWith("viewers", [
			expect.objectContaining({ userId: "u1", user: "alice", revision: 1 }),
			expect.objectContaining({ userId: "u2", user: "bob", revision: 2 }),
		]);
		expect(store.hasPending()).toBe(false);
	});

	it("returns flushed data from get after a successful flush", async () => {
		const store = new ViewerStore({
			load: () => okAsync([record]),
			save: () => okAsync(undefined),
		});

		await store.load();
		const updated: ViewerData = {
			...data,
			state: { version: 1, job: "chop" },
		};
		store.upsert([updated]);
		await store.flush();

		expect(store.get("u1")).toEqual({ ...updated, revision: 2 });
		expect(store.hasPending()).toBe(false);
	});

	it("keeps stored state when a profile update has no state", async () => {
		const withState: ViewerRecord = {
			...data,
			state: { version: 1, job: "chop" },
			revision: 1,
		};
		const save = vi.fn(() => okAsync(undefined));
		const store = new ViewerStore({
			load: () => okAsync([withState]),
			save,
		});

		await store.load();
		store.upsert([{ ...data, user: "alice2" }]);
		await store.flush();

		expect(save).toHaveBeenCalledWith("viewers", [
			expect.objectContaining({
				userId: "u1",
				user: "alice2",
				state: { version: 1, job: "chop" },
				revision: 2,
			}),
		]);
	});

	it("keeps pending records after a failed flush", async () => {
		const save = vi
			.fn()
			.mockImplementationOnce(() =>
				errAsync<void, StorageError>({
					operation: "save",
					cause: new Error("offline"),
				}),
			)
			.mockImplementation(() => okAsync(undefined));
		const store = new ViewerStore({ load: () => okAsync([]), save });

		store.upsert([data]);
		expect((await store.flush()).isErr()).toBe(true);
		expect(store.hasPending()).toBe(true);
		expect((await store.flush()).isOk()).toBe(true);
		expect(save).toHaveBeenCalledTimes(2);
		expect(store.hasPending()).toBe(false);
	});

	it("keeps a record added while a flush is in flight", async () => {
		const save = vi.fn(() =>
			ResultAsync.fromPromise(
				new Promise<void>((resolve) => setTimeout(resolve, 0)),
				toStorageError("save"),
			),
		);
		const store = new ViewerStore({ load: () => okAsync([]), save });

		store.upsert([data]);
		const first = store.flush();
		store.upsert([{ ...data, user: "alice2" }]);
		await first;

		expect(store.hasPending()).toBe(true);
		expect(save).toHaveBeenCalledTimes(1);
	});

	it("assigns revisions above the highest loaded record", async () => {
		const save = vi.fn(() => okAsync(undefined));
		const store = new ViewerStore({
			load: () => okAsync([{ ...data, revision: 100 }]),
			save,
		});

		await store.load();
		store.upsert([{ ...data, user: "alice2" }]);
		await store.flush();

		expect(save).toHaveBeenCalledWith("viewers", [
			expect.objectContaining({ user: "alice2", revision: 101 }),
		]);
	});
});
