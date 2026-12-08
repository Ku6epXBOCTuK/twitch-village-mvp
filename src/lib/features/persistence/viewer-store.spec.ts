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

const ok = (records: ViewerRecord[] = []) =>
	okAsync<ViewerRecord[], StorageError>(records);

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
		const save = vi.fn(() => ok());
		const store = new ViewerStore({ load, save });

		store.upsert([data]);
		const pending = store.flush();
		await Promise.resolve();
		expect(save).not.toHaveBeenCalled();

		release([]);
		await pending;
		expect(save).toHaveBeenCalledTimes(1);
		expect(save).toHaveBeenCalledWith([data], expect.any(String));
		expect(store.hasPending()).toBe(false);
	});

	it("reads the storage once for repeated loads", async () => {
		const load = vi.fn(() => ok([record]));
		const store = new ViewerStore({ load, save: vi.fn(() => ok()) });

		const [a, b] = await Promise.all([store.load(), store.load()]);

		expect(load).toHaveBeenCalledTimes(1);
		expect(a.isOk() ? a.value : null).toEqual(b.isOk() ? b.value : null);
	});

	it("retries a failed load on the next call", async () => {
		let attempt = 0;
		const load = vi.fn(() =>
			attempt++ === 0
				? errAsync<ViewerRecord[], StorageError>(storageError)
				: ok([record]),
		);
		const store = new ViewerStore({ load, save: vi.fn(() => ok()) });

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
		const save = vi.fn(() => ok());
		const store = new ViewerStore({ load: () => ok(), save });

		store.upsert([data]);
		store.upsert([second]);
		await store.flush();

		expect(save).toHaveBeenCalledWith([data, second], expect.any(String));
		expect(store.hasPending()).toBe(false);
	});

	it("returns flushed data from get after a successful flush", async () => {
		const updated: ViewerData = {
			...data,
			state: { version: 1, job: "chop" },
		};
		const saved: ViewerRecord = { ...updated, revision: 2 };
		const store = new ViewerStore({
			load: () => ok([record]),
			save: () => ok([saved]),
		});

		await store.load();
		store.upsert([updated]);
		await store.flush();

		expect(store.get("u1")).toEqual(saved);
		expect(store.hasPending()).toBe(false);
	});

	it("sends a profile-only update without state", async () => {
		const withState: ViewerRecord = {
			...data,
			state: { version: 1, job: "chop" },
			revision: 1,
		};
		const updated: ViewerData = { ...data, user: "alice2" };
		const save = vi.fn(() => ok([{ ...withState, ...updated, revision: 2 }]));
		const store = new ViewerStore({ load: () => ok([withState]), save });

		await store.load();
		store.upsert([updated]);
		await store.flush();

		expect(save).toHaveBeenCalledWith([updated], expect.any(String));
		expect(store.get("u1")?.state).toEqual({ version: 1, job: "chop" });
	});

	it("keeps pending records and the write id after a failed flush", async () => {
		const save = vi
			.fn()
			.mockImplementationOnce(() =>
				errAsync<ViewerRecord[], StorageError>({
					operation: "save",
					cause: new Error("offline"),
				}),
			)
			.mockImplementation(() => ok());
		const store = new ViewerStore({ load: () => ok(), save });

		store.upsert([data]);
		expect((await store.flush()).isErr()).toBe(true);
		expect(store.hasPending()).toBe(true);
		expect((await store.flush()).isOk()).toBe(true);
		expect(save).toHaveBeenCalledTimes(2);
		expect(save.mock.calls[0]?.[1]).toBe(save.mock.calls[1]?.[1]);
		expect(store.hasPending()).toBe(false);
	});

	it("keeps a record added while a flush is in flight", async () => {
		const save = vi.fn(() =>
			ResultAsync.fromPromise(
				new Promise<ViewerRecord[]>((resolve) =>
					setTimeout(() => resolve([]), 0),
				),
				toStorageError("save"),
			),
		);
		const store = new ViewerStore({ load: () => ok(), save });

		store.upsert([data]);
		const first = store.flush();
		store.upsert([{ ...data, user: "alice2" }]);
		await first;

		expect(store.hasPending()).toBe(true);
		expect(save).toHaveBeenCalledTimes(1);
	});

	it("reads fresh state before a flush", async () => {
		const load = vi.fn(() => ok());
		const store = new ViewerStore({ load, save: vi.fn(() => ok()) });

		await store.load();
		store.upsert([data]);
		await store.flush();

		expect(load).toHaveBeenCalledTimes(2);
	});
});
