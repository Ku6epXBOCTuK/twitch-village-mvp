import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { describe, expect, it, vi } from "vitest";
import { type StorageError } from "./port.js";
import {
	mergeProfile,
	type StoredViewer,
	ViewerStore,
} from "./viewer-store.js";

const viewer = (overrides: Partial<StoredViewer> = {}): StoredViewer => ({
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
	...overrides,
});

const storageError: StorageError = {
	operation: "load",
	cause: new Error("offline"),
};

describe("ViewerStore", () => {
	it("does not write before the initial load finished", async () => {
		let release: (value: unknown) => void = () => {};
		const load = vi.fn(() =>
			ResultAsync.fromPromise(
				new Promise<unknown>((resolve) => {
					release = resolve;
				}),
				() => storageError,
			),
		);
		const save = vi.fn(() => okAsync(undefined));
		const store = new ViewerStore({ load, save });

		const pending = store.save([viewer()]);
		await Promise.resolve();
		expect(save).not.toHaveBeenCalled();

		release(null);
		await pending;
		expect(save).toHaveBeenCalledTimes(1);
	});

	it("reads the storage once for repeated loads", async () => {
		const load = vi.fn(() => okAsync<unknown, StorageError>([viewer()]));
		const store = new ViewerStore({ load, save: vi.fn() });

		const [a, b] = await Promise.all([store.load(), store.load()]);

		expect(load).toHaveBeenCalledTimes(1);
		expect(a.isOk() ? a.value : null).toEqual(b.isOk() ? b.value : null);
	});

	it("drops malformed entries", async () => {
		const store = new ViewerStore({
			load: () =>
				okAsync<unknown, StorageError>([
					{ userId: "u1", user: "a", login: "a", lastSeen: 1 },
					"junk",
					null,
				]),
			save: vi.fn(() => okAsync(undefined)),
		});

		const loaded = await store.load();

		expect(loaded.isOk() ? loaded.value : null).toEqual([
			{
				userId: "u1",
				user: "a",
				login: "a",
				lastSeen: 1,
			},
		]);
	});

	it("retries a failed load on the next call", async () => {
		let attempt = 0;
		const load = vi.fn(() =>
			attempt++ === 0
				? errAsync<unknown, StorageError>(storageError)
				: okAsync<unknown, StorageError>([viewer()]),
		);
		const store = new ViewerStore({
			load,
			save: vi.fn(() => okAsync(undefined)),
		});

		const first = await store.load();
		const second = await store.load();

		expect(first.isErr()).toBe(true);
		expect(second.isOk() ? second.value : null).toEqual([viewer()]);
		expect(load).toHaveBeenCalledTimes(2);
	});
});

describe("mergeProfile", () => {
	it("keeps the stored version when nothing changed", () => {
		const prev = viewer({ updatedAt: 42 });

		expect(mergeProfile(prev, viewer(), 99)).toBe(prev);
	});

	it("marks changed content with the new version", () => {
		const prev = viewer({ updatedAt: 42, user: "alice" });

		expect(mergeProfile(prev, viewer({ user: "bob" }), 99)).toEqual({
			...viewer({ user: "bob" }),
			updatedAt: 99,
		});
	});
});
