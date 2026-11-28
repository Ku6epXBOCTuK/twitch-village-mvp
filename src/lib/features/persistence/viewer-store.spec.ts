import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { describe, expect, it, vi } from "vitest";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { StorageError } from "./port.js";
import { ViewerStore } from "./viewer-store.js";

const record: ViewerRecord = {
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
	updatedAt: 1,
};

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

		const pending = store.save([record]);
		await Promise.resolve();
		expect(save).not.toHaveBeenCalled();

		release([]);
		await pending;
		expect(save).toHaveBeenCalledTimes(1);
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
});
