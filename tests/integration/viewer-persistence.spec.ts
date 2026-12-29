import { errAsync, okAsync, ResultAsync } from "neverthrow";
import * as v from "valibot";
import { expect, test, vi } from "vitest";
import {
	defaultPersistedState,
	type PersistedState,
} from "#lib/domain/persisted-state.js";
import {
	type ViewerData,
	viewerDataSchema,
} from "#lib/domain/viewer-record.js";
import { VIEWER_STATE_VERSION } from "#lib/domain/viewer-state.js";
import { type Failure, storageUnavailable } from "#lib/failure.js";
import { GameStateStore } from "#lib/features/persistence/game-state-store.js";
import { createViewportController } from "#lib/game/runtime/context.js";
import { VIEWER_TIMEOUT_MS } from "#lib/game/sim/config.js";
import { createGameRuntime } from "#lib/game/sim/context.js";
import { createGameCore } from "#lib/game/sim/core.js";
import { createProfileSync } from "#lib/game/sim/profile-sync.js";
import { defaultSettings } from "#lib/game/sim/settings.js";
import { createLogicSystems } from "#lib/game/sim/systems/index.js";
import { createViewerTimeoutSystem } from "#lib/game/sim/systems/viewer-timeout.js";
import { createViewerCommandService } from "#lib/game/sim/viewer-commands.js";
import { createViewerRoster } from "#lib/game/sim/viewer-roster.js";
import { createViewerStateController } from "#lib/game/sim/viewer-state.js";
import { makeGameLevel } from "#lib/game/testing.js";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const storedViewer = (overrides: Partial<ViewerData> = {}): ViewerData =>
	v.parse(viewerDataSchema, {
		userId: "u1",
		user: "alice",
		login: "alice",
		lastSeen: 1_000_000,
		...overrides,
	});

const state = (viewers: ViewerData[] = []): PersistedState => ({
	...defaultPersistedState(),
	viewers,
});

const loadFailure: Failure = storageUnavailable("load");
const saveFailure: Failure = storageUnavailable("save");

function createGame(
	options: {
		load?: Promise<PersistedState>;
		loadFn?: () => ResultAsync<PersistedState, Failure>;
		saveFn?: () => ResultAsync<PersistedState, Failure>;
	} = {},
) {
	const saved: PersistedState[] = [];
	let now = 1_000_000;
	const stateStore = new GameStateStore({
		load:
			options.loadFn ??
			(() =>
				ResultAsync.fromPromise(
					options.load ?? Promise.resolve(state()),
					() => loadFailure,
				)),
		save: (incoming) => {
			const active = state(
				incoming.viewers.filter(
					(viewer) => !viewer.bot && viewer.lastSeen >= now - VIEWER_TIMEOUT_MS,
				),
			);
			active.season = incoming.season;
			saved.push(active);
			return options.saveFn?.() ?? okAsync<PersistedState, Failure>(active);
		},
	});
	const ctx = createGameRuntime({
		viewport: createViewportController({ width: 800, height: 600 }).view,
		settings: defaultSettings(),
		profiles: stateStore,
		level: makeGameLevel(),
		nowMs: () => now,
		rng: () => 0.5,
		measureText: () => ({ width: 10, height: 10 }),
	});
	const viewerState = createViewerStateController();
	const roster = createViewerRoster(ctx, viewerState);
	const commands = createViewerCommandService(ctx, viewerState);
	const game = createGameCore(
		ctx,
		[...createLogicSystems(ctx), createViewerTimeoutSystem(roster)],
		roster,
		commands,
	);
	const sync = createProfileSync({
		store: stateStore,
		spawn: (viewers) => roster.restoreStored(viewers),
		onLoaded: (loaded) => viewerState.restore(ctx, loaded.viewers),
		snapshot: () => viewerState.snapshot(ctx),
		flushIntervalMs: 0,
	});
	sync.start();

	return {
		game,
		sync,
		saved,
		setNow: (value: number) => (now = value),
	};
}

async function readyGame(options: Parameters<typeof createGame>[0] = {}) {
	const result = createGame(options);
	await flush();
	result.saved.length = 0;
	return result;
}

test("a chat message persists the viewer", async () => {
	const { game, sync, saved } = await readyGame();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();

	expect(saved.at(-1)?.viewers).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice" }),
	]);
	game.dispose();
	sync.dispose();
});

test("a timed-out viewer leaves the screen and is removed from storage", async () => {
	const { game, sync, saved, setNow } = await readyGame();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();
	saved.length = 0;

	setNow(1_000_000 + VIEWER_TIMEOUT_MS + 60_000);
	game.step(1.1);
	sync.tick(0.1);
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(0);
	expect(saved.at(-1)?.viewers).toEqual([]);
	game.dispose();
	sync.dispose();
});

test("expired profiles are pruned on startup", async () => {
	const { game, sync, saved } = await createGame({
		load: Promise.resolve(
			state([storedViewer({ lastSeen: 1_000_000 - VIEWER_TIMEOUT_MS * 2 })]),
		),
	});
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(0);
	expect(saved.at(-1)?.viewers).toEqual([]);
	game.dispose();
	sync.dispose();
});

test("a viewer appears after a chat message following a timed-out restore", async () => {
	const { game, sync } = await readyGame({
		load: Promise.resolve(
			state([storedViewer({ lastSeen: 1_000_000 - VIEWER_TIMEOUT_MS * 2 })]),
		),
	});

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	const [entity] = [...game.world.with("viewer")];
	expect(entity?.viewer).toEqual(
		expect.objectContaining({
			userId: "u1",
			user: "alice",
			login: "alice",
		}),
	);
	game.dispose();
	sync.dispose();
});

test("a chat message during the initial load neither duplicates nor wipes viewers", async () => {
	let release: (value: PersistedState) => void = () => {};
	const load = new Promise<PersistedState>((resolve) => {
		release = resolve;
	});
	const { game, sync, saved } = createGame({ load });

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();
	expect(saved).toHaveLength(0);

	release(state([storedViewer()]));
	await flush();
	sync.tick(0.1);
	await flush();

	expect([...game.world.with("viewer")]).toHaveLength(1);
	expect(saved.at(-1)?.viewers).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice" }),
	]);
	game.dispose();
	sync.dispose();
});

test("a failed first load is retried and restores stored viewers", async () => {
	const load = vi
		.fn()
		.mockImplementationOnce(() =>
			errAsync<PersistedState, Failure>(loadFailure),
		)
		.mockImplementationOnce(() =>
			okAsync<PersistedState, Failure>(state([storedViewer()])),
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
		.mockImplementationOnce(() =>
			errAsync<PersistedState, Failure>(saveFailure),
		)
		.mockImplementation(() => okAsync<PersistedState, Failure>(state()));
	const options: Parameters<typeof createGame>[0] = {};
	const { game, sync, saved } = await readyGame(options);
	options.saveFn = () => save();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();
	expect(saved).toHaveLength(1);

	sync.tick(1.1);
	await flush();

	expect(saved).toHaveLength(2);
	expect(saved.at(-1)?.viewers).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice" }),
	]);
	game.dispose();
	sync.dispose();
});

test("an assigned job is persisted and restored after restart", async () => {
	const { game, sync, saved } = await readyGame();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	game.assignJob("u1", "chop");
	sync.tick(0.1);
	await flush();

	expect(saved.at(-1)?.viewers).toEqual([
		expect.objectContaining({
			userId: "u1",
			state: { version: VIEWER_STATE_VERSION, job: "chop" },
		}),
	]);

	game.dispose();
	sync.dispose();

	const loaded = saved.at(-1) ?? state();
	const restarted = await readyGame({ load: Promise.resolve(loaded) });

	const [entity] = [...restarted.game.world.with("viewer", "worker")];
	expect(entity.viewer.userId).toBe("u1");
	expect(entity.worker.kind).toBe("chop");
	restarted.game.dispose();
	restarted.sync.dispose();
});

test("cancelling a job removes it from persisted state", async () => {
	const { game, sync, saved } = await readyGame();

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	game.assignJob("u1", "mine");
	sync.tick(0.1);
	await flush();

	game.cancelJob("u1");
	sync.tick(0.1);
	await flush();

	expect(saved.at(-1)?.viewers).toEqual([
		expect.objectContaining({
			userId: "u1",
			state: { version: VIEWER_STATE_VERSION },
		}),
	]);
	game.dispose();
	sync.dispose();
});

test("a chat message during initial load does not override a stored job", async () => {
	let release: (value: PersistedState) => void = () => {};
	const load = new Promise<PersistedState>((resolve) => {
		release = resolve;
	});
	const stored = state([
		storedViewer({
			lastSeen: 1_000_000 - VIEWER_TIMEOUT_MS * 2,
			state: { version: VIEWER_STATE_VERSION, job: "plant" },
		}),
	]);
	const { game, sync, saved } = createGame({ load });

	game.joinViewer({ userId: "u1", user: "alice", login: "alice" });
	sync.tick(0.1);
	await flush();
	expect(saved).toHaveLength(0);

	release(stored);
	await flush();
	sync.tick(0.1);
	await flush();

	const [entity] = [...game.world.with("viewer", "worker")];
	expect(entity.worker.kind).toBe("plant");
	game.dispose();
	sync.dispose();
});

test("repeated messages preserve the current work phase", async () => {
	const { game, sync } = await readyGame();
	const identity = { userId: "u1", user: "alice", login: "alice" };
	game.joinViewer(identity);
	game.assignJob("u1", "chop");
	const [entity] = [...game.world.with("viewer", "worker")];
	if (!entity?.worker) throw new Error("viewer has no worker; assign a job");
	for (let i = 0; i < 200 && entity.worker?.state !== "working"; i++) {
		game.step(0.1);
	}
	expect(entity.worker.state).toBe("working");
	const progress = {
		phaseIndex: entity.worker.phaseIndex,
		timer: entity.worker.timer,
		target: entity.worker.target,
	};

	for (let i = 0; i < 3; i++) {
		game.joinViewer({ ...identity, user: `alice-${i}` });
		sync.tick(0.1);
		await flush();
	}

	const [after] = [...game.world.with("viewer", "worker")];
	expect(after?.worker).toMatchObject(progress);
	game.dispose();
	sync.dispose();
});

test("repeated messages do not restore a cancelled job", async () => {
	const { game, sync, saved } = await readyGame();
	const identity = { userId: "u1", user: "alice", login: "alice" };
	game.joinViewer(identity);
	game.assignJob("u1", "chop");
	sync.tick(0.1);
	await flush();

	game.cancelJob("u1");
	sync.tick(0.1);
	await flush();

	for (let i = 0; i < 3; i++) {
		game.joinViewer({ ...identity, user: `alice-${i}` });
		sync.tick(0.1);
		await flush();
	}

	expect([...game.world.with("viewer", "worker")]).toHaveLength(0);
	expect(saved.at(-1)?.viewers).toEqual([
		expect.objectContaining({ userId: "u1", user: "alice-2" }),
	]);
	game.dispose();
	sync.dispose();
});
