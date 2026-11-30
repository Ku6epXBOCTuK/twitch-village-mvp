import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { ViewerProfile } from "#lib/domain/viewer.js";
import {
	upsertViewerRecords,
	type ViewerRecord,
} from "#lib/domain/viewer-record.js";
import { initDb } from "../db-test-utils.js";
import {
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

const entry = (data: ViewerProfile, updatedAt = NOW): ViewerRecord => ({
	...data,
	updatedAt,
});

const openRepo = (channel = "c1", db = new DatabaseSync(":memory:")) => {
	initDb(db);
	return { db, repo: new SqliteViewersRepo(db, channel) };
};

describe("SqliteViewersRepo", () => {
	it("merges by userId and keeps profiles missing from the payload", () => {
		const { repo } = openRepo();
		repo.upsert([
			entry(profile()),
			entry(profile({ userId: "u2", user: "bob", login: "bob" })),
		]);

		repo.upsert([entry(profile({ user: "carol" }), NOW + 1)]);

		expect(repo.load()).toHaveLength(2);
		expect(repo.get("u1")?.user).toBe("carol");
		expect(repo.get("u2")?.user).toBe("bob");
	});

	it("rejects a write with an older version and accepts a newer one", () => {
		const { repo } = openRepo();
		repo.upsert([entry(profile({ user: "carol" }), NOW + 10)]);

		repo.upsert([entry(profile({ user: "dave" }), NOW)]);
		expect(repo.get("u1")?.user).toBe("carol");

		repo.upsert([entry(profile({ user: "erin" }), NOW + 11)]);
		expect(repo.get("u1")?.user).toBe("erin");
	});

	it("applies the same replace rule as the viewer contract", () => {
		const { repo } = openRepo();
		const stored = [
			entry(profile(), NOW),
			entry(profile({ userId: "u2", user: "bob", login: "bob" }), NOW + 5),
		];
		const incoming = [
			entry(profile({ user: "carol" }), NOW + 1),
			entry(profile({ userId: "u2", user: "bea", login: "bea" }), NOW + 5),
		];
		repo.upsert(stored);
		repo.upsert(incoming);

		expect(repo.load()).toEqual(upsertViewerRecords(stored, incoming));
	});

	it("isolates channels", () => {
		const { db, repo } = openRepo();
		const other = new SqliteViewersRepo(db, "c2");
		repo.upsert([entry(profile({ user: "carol" }))]);
		other.upsert([entry(profile({ user: "dave" }))]);

		expect(repo.get("u1")?.user).toBe("carol");
		expect(other.get("u1")?.user).toBe("dave");
		expect(new SqliteViewersRepo(db, "c3").load()).toEqual([]);
	});

	it("purges only its own channel", () => {
		const db = new DatabaseSync(":memory:");
		const { repo } = openRepo("c1", db);
		repo.upsert([
			entry(profile()),
			entry(
				profile({
					userId: "old",
					lastSeen: NOW - PROFILE_RETENTION_MS - 1,
				}),
			),
			entry(profile({ userId: "bot-1", bot: true })),
		]);
		const other = new SqliteViewersRepo(db, "c2");
		other.upsert([entry(profile({ userId: "other" }))]);

		purgeViewers(db, "c1", NOW);

		expect(repo.load()).toEqual([expect.objectContaining({ userId: "u1" })]);
		expect(other.load()).toEqual([
			expect.objectContaining({ userId: "other" }),
		]);
	});

	it("drops malformed rows on load", () => {
		const { db, repo } = openRepo();
		db.prepare(
			"INSERT INTO viewers (channel, user_id, data, updated_at) VALUES (?, ?, ?, ?)",
		).run(
			"c1",
			"invalid",
			JSON.stringify({ ...profile(), lastSeen: "bad" }),
			NOW,
		);

		expect(repo.load()).toEqual([]);
		expect(repo.get("invalid")).toBeNull();
	});

	it("round-trips viewer state", () => {
		const { repo } = openRepo();
		const record: ViewerRecord = {
			...profile(),
			state: { version: 1, job: "mine" },
			updatedAt: NOW,
		};

		repo.upsert([record]);

		expect(repo.get("u1")).toEqual(record);
	});
});
