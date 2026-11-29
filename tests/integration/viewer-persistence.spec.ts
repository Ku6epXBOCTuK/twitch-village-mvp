import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { expect, test, vi } from "vitest";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import {
	type StorageError,
	toStorageError,
} from "#lib/features/persistence/port.js";
import { ViewerStore } from "#lib/features/persistence/viewer-store.js";
import { VIEWER_TIMEOUT_MS } from "#lib/game/config.js";
import { createGameContext } from "#lib/game/context.js";
import { createGameCore } from "#lib/game/core.js";
import { createProfileSync } from "#lib/game/profile-sync.js";
import { createLogicSystems } from "#lib/game/systems/index.js";
import { makeGameLevel } from "#lib/game/testing.js";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const storedViewer = (overrides: Partial<ViewerRecord> = {}): ViewerRecord => ({
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
	updatedAt: 1,
	...overrides,
});

const loadError: StorageError = {
	operation: "load",
	cause: new Error("offline"),
};
const saveError: StorageError = {
	operation: "save",
	cause: new Error("offline"),
};

function createGame(
	options: {
		load?: Promise<ViewerRecord[]>;
		loadFn?: () => ResultAsync<ViewerRecord[], StorageError>;
		saveFn?: () => ResultAsync<void, StorageError>;
	} = {},
) {
	const saved: ViewerRecord[][] = [];
	const viewerStore = new ViewerStore({
		load:
			options.loadFn ??
			(() =>
				ResultAsync.fromPromise(
					options.load ?? Promise.resolve([]),
					toStorageError("load"),
				)),
		save: (_key, viewers) => {
			saved.push(viewers);
			return options.saveFn?.() ?? okAsync(undefined);
		},
	});
	let now = 1_000_000;
	const ctx = createGameContext({
		screen: { width: 800, height: 600 },
		viewerStore,
		level: makeGameLevel(),
		now: () => now,
		rng: () => 0.5,
		measureText: () => ({ width: 10, height: 10 }),
	});
	const game = createGameCore(ctx, createLogicSystems(ctx));
	const sync = createProfileSync({
		store: viewerStore,
		restore: (records) => game.restoreProfiles(records),
		snapshot: () => game.snapshotProfiles(),
		isDirty: () => ctx.viewersDirty,
		markSynced: () => {
			ctx.viewersDirty = false;
		},
	});
	sync.start();

	return {
		game,
		sync,
		saved,
		setNow: (value: number) => (now = value),
	};
}

test("a chat message persists the viewer", async () => {
	const { game, sync, saved } = createGame();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();

	expect(saved).toEqual([
		[expect.objectContaining({ userId: "u1", user: "alice" })],
	]);
	game.dispose();
	sync.dispose();
});

test("a timed-out viewer leaves the screen but keeps the profile", async () => {
	const { game, sync, saved, setNow } = createGame();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();
	saved.length = 0;

	setNow(1_000_000 + VIEWER_TIMEOUT_MS + 60_000);
	game.step(1.1);
	sync.tick(0.1);
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(0);
	expect(saved.at(-1)).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice" }),
	]);
	game.dispose();
	sync.dispose();
});

test("a stored viewer returns on a new chat message", async () => {
	const { game, sync } = createGame({
		load: Promise.resolve([
			storedViewer({ lastSeen: 1_000_000 - VIEWER_TIMEOUT_MS * 2 }),
		]),
	});
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(0);

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	const [entity] = [...game.world.with("viewer")];
	expect(entity.viewer).not.toHaveProperty("updatedAt");
	game.dispose();
	sync.dispose();
});

test("a chat message during the initial load neither duplicates nor wipes viewers", async () => {
	let release: (value: ViewerRecord[]) => void = () => {};
	const load = new Promise<ViewerRecord[]>((resolve) => {
		release = resolve;
	});
	const { game, sync, saved } = createGame({ load });

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();
	expect(saved).toHaveLength(0);

	release([storedViewer()]);
	await flush();
	sync.tick(0.1);
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(1);
	expect(saved.at(-1)).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice" }),
	]);
	game.dispose();
	sync.dispose();
});

test("a failed first load is retried and restores stored viewers", async () => {
	const load = vi
		.fn()
		.mockImplementationOnce(() =>
			errAsync<ViewerRecord[], StorageError>(loadError),
		)
		.mockImplementationOnce(() =>
			okAsync<ViewerRecord[], StorageError>([storedViewer()]),
		);
	const { game, sync } = createGame({ loadFn: load });
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(0);
	sync.tick(1.1);
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(1);
	expect(load).toHaveBeenCalledTimes(2);
	game.dispose();
	sync.dispose();
});

test("a failed save keeps the pending change and writes it after recovery", async () => {
	const save = vi
		.fn()
		.mockImplementationOnce(() => errAsync<void, StorageError>(saveError))
		.mockImplementation(() => okAsync(undefined));
	const { game, sync, saved } = createGame({ saveFn: () => save() });

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();
	expect(saved).toHaveLength(1);

	sync.tick(1.1);
	await flush();

	expect(saved).toHaveLength(2);
	expect(saved.at(-1)).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice" }),
	]);
	game.dispose();
	sync.dispose();
});
