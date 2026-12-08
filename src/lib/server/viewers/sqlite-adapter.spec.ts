import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ViewerProfile } from "#lib/domain/viewer.js";
import type { ViewerData, ViewerRecord } from "#lib/domain/viewer-record.js";
import { logger } from "#lib/logger.js";
import { initDb } from "../db-test-utils.js";
import {
	compactViewers,
	PROFILE_RETENTION_MS,
	purgeViewers,
	SqliteViewersRepo,
} from "./sqlite-adapter.js";

const NOW = 1_700_000_000_000;

const profile = (overrides: Partial<ViewerProfile> = {}): ViewerProfile => ({
	userId: "u1",
	user: "alice",
	login: "alice",
	lastSeen: NOW - 1_000,
	...overrides,
});

const entry = (data: ViewerProfile): ViewerData => ({ ...data });

let sequence = 0;
const writeId = () => `write-${++sequence}`;

const openRepo = (channel = "c1", db = new DatabaseSync(":memory:")) => {
	initDb(db);
	return { db, repo: new SqliteViewersRepo(db, channel) };
};

const read = (repo: SqliteViewersRepo, userId: string): ViewerRecord | null => {
	const result = repo.get(userId);
	if (result.isErr()) throw result.error;
	return result.value;
};

const loaded = (repo: SqliteViewersRepo): ViewerRecord[] => {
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

describe("SqliteViewersRepo", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("merges by userId and keeps profiles missing from the payload", () => {
		const { repo } = openRepo();
		repo.upsert(
			[
				entry(profile()),
				entry(profile({ userId: "u2", user: "bob", login: "bob" })),
			],
			writeId(),
		);

		repo.upsert([entry(profile({ user: "carol" }))], writeId());

		expect(loaded(repo)).toHaveLength(2);
		expect(read(repo, "u1")?.user).toBe("carol");
		expect(read(repo, "u2")?.user).toBe("bob");
	});

	it("assigns a distinct increasing revision to every record in a batch", () => {
		const { repo } = openRepo();
		repo.upsert(
			[
				entry(profile()),
				entry(profile({ userId: "u2", user: "bob", login: "bob" })),
			],
			writeId(),
		);
		expect(read(repo, "u1")?.revision).toBe(1);
		expect(read(repo, "u2")?.revision).toBe(2);

		repo.upsert([entry(profile({ user: "carol" }))], writeId());
		expect(read(repo, "u1")?.revision).toBe(3);
		expect(read(repo, "u1")?.user).toBe("carol");
	});

	it("keeps revisions independent per channel", () => {
		const { db, repo } = openRepo();
		const other = new SqliteViewersRepo(db, "c2");
		repo.upsert([entry(profile())], writeId());
		other.upsert([entry(profile())], writeId());

		expect(read(repo, "u1")?.revision).toBe(1);
		expect(read(other, "u1")?.revision).toBe(1);
	});

	it("a stored row with a future version does not block later writes", () => {
		const { db, repo } = openRepo();
		seedRow(db, "c1", profile(), NOW + 1_000_000);

		repo.upsert([entry(profile({ user: "carol" }))], writeId());
		expect(read(repo, "u1")?.user).toBe("carol");
		expect(read(repo, "u1")?.revision).toBe(NOW + 1_000_001);

		repo.upsert([entry(profile({ user: "dave" }))], writeId());
		expect(read(repo, "u1")?.user).toBe("dave");
	});

	it("rejects malformed input without consuming a revision", () => {
		const { repo } = openRepo();
		const result = repo.upsert(
			[{ userId: "", user: "alice", login: "alice", lastSeen: NOW }],
			writeId(),
		);
		expect(result.isErr()).toBe(true);
		if (result.isErr()) expect(result.error.code).toBe("storage.invalid");
		expect(loaded(repo)).toEqual([]);

		repo.upsert([entry(profile())], writeId());
		expect(read(repo, "u1")?.revision).toBe(1);
	});

	it("isolates channels", () => {
		const { db, repo } = openRepo();
		const other = new SqliteViewersRepo(db, "c2");
		repo.upsert([entry(profile({ user: "carol" }))], writeId());
		other.upsert(
			[entry(profile({ userId: "u2", user: "dave", login: "dave" }))],
			writeId(),
		);

		expect(read(repo, "u1")?.user).toBe("carol");
		expect(read(other, "u2")?.user).toBe("dave");
		expect(loaded(new SqliteViewersRepo(db, "c3"))).toEqual([]);
	});

	it("archives stale and bot rows without deleting them", () => {
		const { db, repo } = openRepo();
		repo.upsert(
			[
				entry(profile()),
				entry(
					profile({ userId: "old", lastSeen: NOW - PROFILE_RETENTION_MS - 1 }),
				),
				entry(profile({ userId: "bot-1", bot: true })),
			],
			writeId(),
		);

		purgeViewers(db, "c1", NOW);

		expect(loaded(repo)).toEqual([expect.objectContaining({ userId: "u1" })]);
		const archived = db
			.prepare(
				"SELECT user_id, deleted_at FROM viewers WHERE deleted_at IS NOT NULL ORDER BY user_id",
			)
			.all() as { user_id: string; deleted_at: number }[];
		expect(archived).toEqual([
			{ user_id: "bot-1", deleted_at: NOW },
			{ user_id: "old", deleted_at: NOW },
		]);
	});

	it("keeps archived rows archived on later purges", () => {
		const { db } = openRepo();
		seedRow(db, "c1", profile({ userId: "old", lastSeen: 1 }));

		purgeViewers(db, "c1", NOW);
		purgeViewers(db, "c1", NOW + 10_000);

		const row = db
			.prepare("SELECT deleted_at FROM viewers WHERE user_id = ?")
			.get("old") as { deleted_at: number };
		expect(row.deleted_at).toBe(NOW);
	});

	it("compacts only archived rows older than the cutoff", () => {
		const { db, repo } = openRepo();
		repo.upsert(
			[entry(profile()), entry(profile({ userId: "old", lastSeen: 1 }))],
			writeId(),
		);
		const other = new SqliteViewersRepo(db, "c2");
		other.upsert(
			[
				entry(
					profile({
						userId: "old",
						user: "other",
						login: "other",
						lastSeen: 1,
					}),
				),
			],
			writeId(),
		);

		purgeViewers(db, "c1", NOW);
		purgeViewers(db, "c2", NOW);
		compactViewers(db, "c1", NOW + 1);

		const remaining = db
			.prepare("SELECT channel, user_id FROM viewers ORDER BY channel, user_id")
			.all() as { channel: string; user_id: string }[];
		expect(remaining).toEqual([
			{ channel: "c1", user_id: "u1" },
			{ channel: "c2", user_id: "old" },
		]);
	});

	it("does not resurrect an archived profile on upsert", () => {
		const { db, repo } = openRepo();
		repo.upsert([entry(profile())], writeId());
		purgeViewers(db, "c1", NOW + PROFILE_RETENTION_MS + 2_000);
		expect(read(repo, "u1")).toBeNull();

		repo.upsert([entry(profile({ user: "carol" }))], writeId());
		expect(read(repo, "u1")).toBeNull();
		const row = db
			.prepare("SELECT deleted_at FROM viewers WHERE user_id = ?")
			.get("u1") as { deleted_at: number | null };
		expect(row.deleted_at).not.toBeNull();
	});

	it("keeps a profile with an invalid state", () => {
		const { db, repo } = openRepo();
		const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
		seedRow(db, "c1", profile(), 1, JSON.stringify({ version: 2 }));

		expect(read(repo, "u1")).toEqual(
			expect.objectContaining({ userId: "u1", user: "alice" }),
		);
		expect(read(repo, "u1")?.state).toBeUndefined();
		expect(warn).toHaveBeenCalled();
	});

	it("keeps a profile with unparseable state JSON", () => {
		const { db, repo } = openRepo();
		const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
		seedRow(db, "c1", profile(), 1, "{broken");

		expect(read(repo, "u1")?.state).toBeUndefined();
		expect(warn).toHaveBeenCalled();
	});

	it("round-trips viewer state", () => {
		const { repo } = openRepo();
		const data: ViewerData = {
			...profile(),
			state: { version: 1, job: "mine" },
		};

		repo.upsert([data], writeId());

		expect(read(repo, "u1")).toEqual({ ...data, revision: 1 });
	});

	it("keeps the stored state when an update has no state", () => {
		const { repo } = openRepo();
		repo.upsert(
			[{ ...profile(), state: { version: 1, job: "chop" } }],
			writeId(),
		);

		repo.upsert([entry(profile({ user: "carol" }))], writeId());

		expect(read(repo, "u1")).toEqual(
			expect.objectContaining({
				user: "carol",
				state: { version: 1, job: "chop" },
			}),
		);
	});

	it("does not write twice for the same write id", () => {
		const { repo } = openRepo();
		const id = writeId();
		repo.upsert([entry(profile())], id);
		const written = read(repo, "u1");

		repo.upsert([entry(profile({ user: "carol" }))], id);

		expect(read(repo, "u1")).toEqual(written);
		expect(read(repo, "u1")?.revision).toBe(1);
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
