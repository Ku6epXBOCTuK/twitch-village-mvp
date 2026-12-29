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

describe("game state schema", () => {
	it("drops archived rows when the deleted_at column is removed", () => {
		const db = new DatabaseSync(":memory:");
		applyMigrations(db, FILES);
		expect(rollbackMigrations(db, FILES, 4)).toEqual([
			"006_game_state",
			"005_drop_deleted_at",
		]);

		db.prepare(`
			INSERT INTO viewers (channel, user_id, user, login, last_seen, bot, state, updated_at, deleted_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		`).run("c1", "old", "old", "old", 1, 0, null, 1, 1);

		expect(applyMigrations(db, FILES)).toEqual([
			"005_drop_deleted_at",
			"006_game_state",
		]);
		expect(db.prepare("SELECT COUNT(*) AS count FROM viewers").get()).toEqual({
			count: 0,
		});
	});

	it("creates the game_state table in migration 006", () => {
		const db = new DatabaseSync(":memory:");
		applyMigrations(db, FILES);
		expect(rollbackMigrations(db, FILES, 5)).toEqual(["006_game_state"]);
		expect(
			db
				.prepare(
					"SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'game_state'",
				)
				.get(),
		).toBeUndefined();
		expect(applyMigrations(db, FILES)).toEqual(["006_game_state"]);
		expect(
			db
				.prepare(
					"SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'game_state'",
				)
				.get(),
		).toEqual({ name: "game_state" });
	});
});
