import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
	applyMigrations,
	collectMigrations,
	rollbackMigrations,
	type MigrationFiles,
} from "./core.js";

function ledger(db: DatabaseSync): { version: number; name: string }[] {
	return db
		.prepare("SELECT version, name FROM schema_migrations ORDER BY version")
		.all() as { version: number; name: string }[];
}

function tables(db: DatabaseSync, names: string[]): string[] {
	const found = db
		.prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
		.all() as { name: string }[];
	return found
		.map((row) => row.name)
		.filter((name) => names.includes(name))
		.sort();
}

describe("sql migrations", () => {
	it("applies pending files in version order and accepts new files later", () => {
		const db = new DatabaseSync(":memory:");
		const files: MigrationFiles = {
			"002_second.sql": "CREATE TABLE second (id INTEGER);",
			"001_first.sql": "CREATE TABLE first (id INTEGER);",
		};

		expect(applyMigrations(db, files)).toEqual(["001_first", "002_second"]);
		expect(applyMigrations(db, files)).toEqual([]);
		expect(ledger(db)).toEqual([
			{ version: 1, name: "first" },
			{ version: 2, name: "second" },
		]);

		files["003_third.sql"] = "CREATE TABLE third (id INTEGER);";
		expect(applyMigrations(db, files)).toEqual(["003_third"]);
		expect(tables(db, ["first", "second", "third"])).toEqual([
			"first",
			"second",
			"third",
		]);
	});

	it("rejects a changed applied migration", () => {
		const db = new DatabaseSync(":memory:");
		applyMigrations(db, {
			"001_first.sql": "CREATE TABLE first (id INTEGER);",
		});

		expect(() =>
			applyMigrations(db, { "001_first.sql": "CREATE TABLE first (id TEXT);" }),
		).toThrow(/changed/);
	});

	it("rejects a missing applied migration", () => {
		const db = new DatabaseSync(":memory:");
		applyMigrations(db, {
			"001_first.sql": "CREATE TABLE first (id INTEGER);",
		});

		expect(() => applyMigrations(db, {})).toThrow(/missing/);
	});

	it("rolls back to a target version in reverse order", () => {
		const db = new DatabaseSync(":memory:");
		const files: MigrationFiles = {
			"001_first.sql": "CREATE TABLE first (id INTEGER);",
			"001_first.down.sql": "DROP TABLE first;",
			"002_second.sql": "CREATE TABLE second (id INTEGER);",
			"002_second.down.sql": "DROP TABLE second;",
		};
		applyMigrations(db, files);

		expect(rollbackMigrations(db, files, 1)).toEqual(["002_second"]);
		expect(ledger(db)).toEqual([{ version: 1, name: "first" }]);
		expect(tables(db, ["first", "second"])).toEqual(["first"]);

		expect(rollbackMigrations(db, files, 0)).toEqual(["001_first"]);
		expect(ledger(db)).toEqual([]);
		expect(tables(db, ["first", "second"])).toEqual([]);
	});

	it("refuses rollback without a down file and leaves history intact", () => {
		const db = new DatabaseSync(":memory:");
		const files: MigrationFiles = {
			"001_first.sql": "CREATE TABLE first (id INTEGER);",
			"002_second.sql": "CREATE TABLE second (id INTEGER);",
			"002_second.down.sql": "DROP TABLE second;",
		};
		applyMigrations(db, files);

		expect(() => rollbackMigrations(db, files, 0)).toThrow(/no down migration/);
		expect(ledger(db)).toHaveLength(2);
	});

	it("leaves no ledger row or table when a migration fails", () => {
		const db = new DatabaseSync(":memory:");
		const files: MigrationFiles = {
			"001_first.sql": "CREATE TABLE first (id INTEGER);",
			"002_bad.sql": "CREATE TABLE second (id INTEGER); SELECT * FROM missing;",
		};

		expect(() => applyMigrations(db, files)).toThrow();
		expect(ledger(db)).toEqual([]);
		expect(tables(db, ["first", "second"])).toEqual([]);
	});

	it("rejects invalid filenames and duplicate versions", () => {
		const db = new DatabaseSync(":memory:");
		expect(() => collectMigrations({ "init.sql": "SELECT 1;" })).toThrow(
			/invalid filename/,
		);
		expect(() =>
			collectMigrations({
				"001_first.sql": "SELECT 1;",
				"001_other.sql": "SELECT 2;",
			}),
		).toThrow(/duplicate version/);
		expect(db.prepare("SELECT 1 AS ok").get()).toEqual({ ok: 1 });
	});
});
