import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
	applyMigrations,
	type MigrationFiles,
	rollbackMigrations,
} from "./core.js";

const FILES: MigrationFiles = import.meta.glob<string>("./*.sql", {
	query: "?raw",
	import: "default",
	eager: true,
});

describe("viewer profile schema", () => {
	it("drops archived rows when the deleted_at column is removed", () => {
		const db = new DatabaseSync(":memory:");
		applyMigrations(db, FILES);
		expect(rollbackMigrations(db, FILES, 4)).toEqual(["005_drop_deleted_at"]);

		db.prepare(`
			INSERT INTO viewers (channel, user_id, user, login, last_seen, bot, state, updated_at, deleted_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		`).run("c1", "old", "old", "old", 1, 0, null, 1, 1);

		expect(applyMigrations(db, FILES)).toEqual(["005_drop_deleted_at"]);
		expect(db.prepare("SELECT COUNT(*) AS count FROM viewers").get()).toEqual({
			count: 0,
		});
		expect(() => db.prepare("SELECT deleted_at FROM viewers").get()).toThrow(
			/no such column/,
		);
	});
});
