import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initDb } from "../db-test-utils.js";
import { SqliteDonorsRepo } from "./sqlite-adapter.js";

let db: DatabaseSync;

beforeEach(() => {
	db = new DatabaseSync(":memory:");
	initDb(db);
});

afterEach(() => {
	db.close();
});

describe("SqliteDonorsRepo", () => {
	it("adds, checks and removes normalized logins", () => {
		const donors = new SqliteDonorsRepo(db, "chan");
		expect(donors.has("alice")).toBe(false);

		donors.add(" Alice ");
		expect(donors.has("ALICE")).toBe(true);

		donors.remove("Alice");
		expect(donors.has("alice")).toBe(false);
	});

	it("keeps channels isolated", () => {
		new SqliteDonorsRepo(db, "chan-1").add("alice");
		expect(new SqliteDonorsRepo(db, "chan-2").has("alice")).toBe(false);
		expect(new SqliteDonorsRepo(db, "chan-1").has("alice")).toBe(true);
	});

	it("reads the same state through a new repository", () => {
		new SqliteDonorsRepo(db, "chan").add("alice");
		expect(new SqliteDonorsRepo(db, "chan").has("ALICE")).toBe(true);
	});

	it("keeps donors after the database is reopened", () => {
		const path = join(
			mkdtempSync(join(tmpdir(), "twivil-donors-")),
			"donors.db",
		);
		const first = new DatabaseSync(path);
		initDb(first);
		new SqliteDonorsRepo(first, "chan").add("Alice");
		first.close();

		const second = new DatabaseSync(path);
		initDb(second);
		try {
			expect(new SqliteDonorsRepo(second, "chan").has("ALICE")).toBe(true);
		} finally {
			second.close();
		}
	});
});
