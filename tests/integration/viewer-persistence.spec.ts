import { okAsync, ResultAsync } from "neverthrow";
import { expect, test, vi } from "vitest";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import { toStorageError } from "#lib/features/persistence/port.js";
import { ViewerStore } from "#lib/features/persistence/viewer-store.js";
import { VIEWER_TIMEOUT_MS } from "#lib/game/config.js";
import { createGameContext } from "#lib/game/context.js";
import { createGameCore } from "#lib/game/core.js";
import { createLogicSystems } from "#lib/game/systems/index.js";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const storedViewer = (overrides: Partial<ViewerRecord> = {}): ViewerRecord => ({
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: 1_000_000,
	updatedAt: 1,
	...overrides,
});

function createGame(options: { load?: Promise<ViewerRecord[]> } = {}) {
	const saved: ViewerRecord[][] = [];
	const viewerStore = new ViewerStore({
		load: vi.fn(() =>
			ResultAsync.fromPromise(
				options.load ?? Promise.resolve([]),
				toStorageError("load"),
			),
		),
		save: (_key, viewers) => {
			saved.push(viewers);
			return okAsync(undefined);
		},
	});
	let now = 1_000_000;
	const ctx = createGameContext({
		screen: { width: 800, height: 600 },
		viewerStore,
		now: () => now,
		rng: () => 0.5,
		measureText: () => ({ width: 10, height: 10 }),
	});
	const game = createGameCore(ctx, createLogicSystems(ctx));

	return { game, saved, setNow: (value: number) => (now = value) };
}

test("a chat message persists the viewer", async () => {
	const { game, saved } = createGame();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	game.step(0.1);
	await flush();

	expect(saved).toEqual([
		[expect.objectContaining({ userId: "u1", user: "alice" })],
	]);
	game.dispose();
});

test("a timed-out viewer leaves the screen but keeps the profile", async () => {
	const { game, saved, setNow } = createGame();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	game.step(0.1);
	await flush();
	saved.length = 0;

	setNow(1_000_000 + VIEWER_TIMEOUT_MS + 60_000);
	game.step(1.1);
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(0);
	expect(saved.at(-1)).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice" }),
	]);
	game.dispose();
});

test("a stored viewer returns on a new chat message", async () => {
	const { game } = createGame({
		load: Promise.resolve([
			storedViewer({ lastSeen: 1_000_000 - VIEWER_TIMEOUT_MS * 2 }),
		]),
	});
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(0);

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	const [entity] = [...game.world.with("viewer")];
	expect(entity.viewer).not.toHaveProperty("updatedAt");
	game.dispose();
});

test("a chat message during the initial load neither duplicates nor wipes viewers", async () => {
	let release: (value: ViewerRecord[]) => void = () => {};
	const load = new Promise<ViewerRecord[]>((resolve) => {
		release = resolve;
	});
	const { game, saved } = createGame({ load });

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	game.step(0.1);
	await flush();
	expect(saved).toHaveLength(0);

	release([storedViewer()]);
	await flush();
	game.step(0.1);
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(1);
	expect(saved.at(-1)).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice" }),
	]);
	game.dispose();
});
