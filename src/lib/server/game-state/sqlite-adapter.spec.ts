import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	defaultPersistedState,
	type PersistedState,
} from "#lib/domain/persisted-state.js";
import type { ViewerProfile } from "#lib/domain/viewer.js";
import type { ViewerData } from "#lib/domain/viewer-record.js";
import { VIEWER_TIMEOUT_MS } from "#lib/domain/viewer.js";
import { logger } from "#lib/logger.js";
import { initDb } from "../db-test-utils.js";
import { SqliteGameStateRepo } from "./sqlite-adapter.js";

const NOW = 1_700_000_000_000;

const profile = (overrides: Partial<ViewerProfile> = {}): ViewerProfile => ({
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: NOW - 1_000,
	...overrides,
});

const entry = (data: ViewerProfile): ViewerData => ({ ...data });

const state = (
	viewers: ViewerData[] = [],
	current: "summer" | "winter" = "summer",
): PersistedState => ({
	...defaultPersistedState(),
	season: { current },
	viewers,
});

let sequence = 0;
const writeId = () => `write-${++sequence}`;

const openRepo = (
	channel = "c1",
	db = new DatabaseSync(":memory:"),
	now: () => number = () => NOW,
) => {
	initDb(db);
	return { db, repo: new SqliteGameStateRepo(db, channel, now) };
};

const loaded = (repo: SqliteGameStateRepo): PersistedState => {
	const result = repo.load();
	if (result.isErr()) throw result.error;
	return result.value;
};

function seedRow(
	db: DatabaseSync,
	channel: string,
	data: ViewerData,
	updatedAt = 1,
	stateRaw = data.state === undefined ? null : JSON.stringify(data.state),
): void {
	db.prepare(`
		INSERT INTO viewers (channel, user_id, user, login, last_seen, bot, state, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)
	`).run(
		channel,
		data.userId,
		data.user,
		data.login,
		data.lastSeen,
		data.bot ? 1 : 0,
		stateRaw,
		updatedAt,
	);
}

describe("SqliteGameStateRepo", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("merges by userId and keeps profiles missing from the payload", () => {
		const { repo } = openRepo();
		repo.save(
			state([
				entry(profile()),
				entry(profile({ userId: "u2", user: "bob", login: "bob" })),
			]),
			writeId(),
		);

		repo.save(state([entry(profile({ user: "carol" }))]), writeId());

		expect(loaded(repo).viewers).toHaveLength(2);
		expect(loaded(repo).viewers.find((v) => v.userId === "u1")?.user).toBe(
			"carol",
		);
		expect(loaded(repo).viewers.find((v) => v.userId === "u2")?.user).toBe(
			"bob",
		);
	});

	it("assigns a distinct increasing revision to every record in a batch", () => {
		const { db, repo } = openRepo();
		repo.save(
			state([
				entry(profile()),
				entry(profile({ userId: "u2", user: "bob", login: "bob" })),
			]),
			writeId(),
		);
		const revisions = () =>
			Object.fromEntries(
				(
					db.prepare("SELECT user_id, updated_at FROM viewers").all() as {
						user_id: string;
						updated_at: number;
					}[]
				).map((row) => [row.user_id, row.updated_at]),
			);

		expect(revisions()).toEqual({ u1: 1, u2: 2 });

		repo.save(state([entry(profile({ user: "carol" }))]), writeId());
		expect(revisions()).toEqual({ u1: 3, u2: 2 });
	});

	it("keeps revisions independent per channel", () => {
		const { db, repo } = openRepo();
		const other = new SqliteGameStateRepo(db, "c2", () => NOW);
		repo.save(state([entry(profile())]), writeId());
		other.save(state([entry(profile())]), writeId());

		const revisions = db
			.prepare("SELECT channel, updated_at FROM viewers")
			.all() as { channel: string; updated_at: number }[];
		expect(revisions).toEqual([
			{ channel: "c1", updated_at: 1 },
			{ channel: "c2", updated_at: 1 },
		]);
	});

	it("a stored row with a future version does not block later writes", () => {
		const { db, repo } = openRepo();
		seedRow(db, "c1", profile(), NOW + 1_000_000);

		repo.save(state([entry(profile({ user: "carol" }))]), writeId());

		const row = db.prepare("SELECT user, updated_at FROM viewers").get() as {
			user: string;
			updated_at: number;
		};
		expect(row).toEqual({ user: "carol", updated_at: NOW + 1_000_001 });
	});

	it("rejects malformed input without consuming a revision", () => {
		const { repo } = openRepo();
		const result = repo.save(
			state([{ userId: "", user: "alice", login: "alice", lastSeen: NOW }]),
			writeId(),
		);
		expect(result.isErr()).toBe(true);
		if (result.isErr()) expect(result.error.code).toBe("storage.invalid");
		expect(loaded(repo).viewers).toEqual([]);

		repo.save(state([entry(profile())]), writeId());
		const row = repo.load();
		if (row.isOk()) expect(row.value.season).toEqual({ current: "summer" });
	});

	it("isolates channels", () => {
		const { db, repo } = openRepo();
		const other = new SqliteGameStateRepo(db, "c2", () => NOW);
		repo.save(state([entry(profile({ user: "carol" }))], "winter"), writeId());
		other.save(
			state([entry(profile({ userId: "u2", user: "dave", login: "dave" }))]),
			writeId(),
		);

		expect(loaded(repo).season.current).toBe("winter");
		expect(loaded(other).season.current).toBe("summer");
		expect(loaded(new SqliteGameStateRepo(db, "c3", () => NOW))).toEqual(
			state(),
		);
	});

	it("hides stale and bot profiles in reads", () => {
		const { db, repo } = openRepo();
		seedRow(db, "c1", profile());
		seedRow(
			db,
			"c1",
			profile({ userId: "old", lastSeen: NOW - VIEWER_TIMEOUT_MS - 1 }),
		);
		seedRow(db, "c1", profile({ userId: "bot-1", bot: true }));

		expect(loaded(repo).viewers).toEqual([
			expect.objectContaining({ userId: "u1" }),
		]);
	});

	it("applies the AFK cutoff as time passes without a write", () => {
		const db = new DatabaseSync(":memory:");
		initDb(db);
		let now = NOW;
		const repo = new SqliteGameStateRepo(db, "c1", () => now);
		seedRow(db, "c1", profile());

		expect(loaded(repo).viewers).toHaveLength(1);
		now = NOW + VIEWER_TIMEOUT_MS + 1;
		expect(loaded(repo).viewers).toEqual([]);
	});

	it("deletes inactive rows on the next save, scoped to the channel", () => {
		const { db, repo } = openRepo();
		seedRow(
			db,
			"c1",
			profile({ userId: "old", lastSeen: NOW - VIEWER_TIMEOUT_MS - 1 }),
		);
		seedRow(db, "c1", profile({ userId: "fresh" }));
		seedRow(
			db,
			"c2",
			profile({ userId: "old", lastSeen: NOW - VIEWER_TIMEOUT_MS - 1 }),
		);

		repo.save(
			state([entry(profile({ userId: "u2", user: "bob", login: "bob" }))]),
			writeId(),
		);

		const rows = db
			.prepare("SELECT channel, user_id FROM viewers ORDER BY channel, user_id")
			.all() as { channel: string; user_id: string }[];
		expect(rows).toEqual([
			{ channel: "c1", user_id: "fresh" },
			{ channel: "c1", user_id: "u2" },
			{ channel: "c2", user_id: "old" },
		]);
	});

	it("deletes expired rows and ignores stale snapshots", () => {
		const db = new DatabaseSync(":memory:");
		initDb(db);
		let now = NOW;
		const repo = new SqliteGameStateRepo(db, "c1", () => now);
		repo.save(state([entry(profile())]), writeId());

		now = NOW + VIEWER_TIMEOUT_MS + 2_000;
		expect(loaded(repo).viewers).toEqual([]);
		repo.save(state([entry(profile({ user: "carol" }))]), writeId());
		expect(loaded(repo).viewers).toEqual([]);
		const rows = db.prepare("SELECT user, updated_at FROM viewers").all() as {
			user: string;
			updated_at: number;
		}[];
		expect(rows).toEqual([]);

		repo.save(
			state([entry(profile({ user: "dave", lastSeen: now }))]),
			writeId(),
		);
		expect(loaded(repo).viewers).toEqual([
			expect.objectContaining({ user: "dave" }),
		]);
	});

	it("keeps a profile with an invalid state", () => {
		const { db, repo } = openRepo();
		const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
		seedRow(db, "c1", profile(), 1, JSON.stringify({ version: 2 }));

		expect(loaded(repo).viewers).toEqual([
			expect.objectContaining({
				userId: "u1",
				user: "alice",
				state: undefined,
			}),
		]);
		expect(warn).toHaveBeenCalled();
	});

	it("keeps a profile with unparseable state JSON", () => {
		const { db, repo } = openRepo();
		const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
		seedRow(db, "c1", profile(), 1, "{broken");

		expect(loaded(repo).viewers[0]?.state).toBeUndefined();
		expect(warn).toHaveBeenCalled();
	});

	it("round-trips viewer state and season together", () => {
		const { repo } = openRepo();
		const data: ViewerData = {
			...profile(),
			state: { version: 1, job: "mine" },
		};

		repo.save(state([data], "winter"), writeId());

		expect(loaded(repo)).toEqual({
			version: 1,
			season: { current: "winter" },
			viewers: [data],
		});
	});

	it("saves the season even when there are no viewers", () => {
		const { repo } = openRepo();
		repo.save(state([], "winter"), writeId());
		expect(loaded(repo)).toEqual(state([], "winter"));

		repo.save(state([], "summer"), writeId());
		expect(loaded(repo)).toEqual(state([], "summer"));
	});

	it("keeps the stored state when an update has no state", () => {
		const { repo } = openRepo();
		repo.save(
			state([{ ...profile(), state: { version: 1, job: "chop" } }]),
			writeId(),
		);

		repo.save(state([entry(profile({ user: "carol" }))]), writeId());

		expect(loaded(repo).viewers).toEqual([
			expect.objectContaining({
				user: "carol",
				state: { version: 1, job: "chop" },
			}),
		]);
	});

	it("uses the default season when the stored JSON is invalid", () => {
		const { db, repo } = openRepo();
		const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
		db.prepare(
			"INSERT INTO game_state (channel, state, updated_at) VALUES (?, ?, ?)",
		).run("c1", "{broken", NOW);

		expect(loaded(repo).season).toEqual({ current: "summer" });
		expect(warn).toHaveBeenCalled();
	});

	it("does not write twice for the same write id", () => {
		const { repo } = openRepo();
		const id = writeId();
		repo.save(state([entry(profile())], "winter"), id);
		const written = loaded(repo);

		repo.save(state([entry(profile({ user: "carol" }))], "summer"), id);

		expect(loaded(repo)).toEqual(written);
	});

	it("reports a storage failure as a typed failure", () => {
		const { db, repo } = openRepo();
		db.close();
		const result = repo.load();

		expect(result.isErr()).toBe(true);
		if (result.isErr()) {
			expect(result.error).toEqual({
				code: "storage.unavailable",
				operation: "load",
			});
		}
	});
});
