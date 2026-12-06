import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { afterAll, describe, expect, it, vi } from "vitest";
import { initDb } from "./db-test-utils.js";

const dir = mkdtempSync(join(tmpdir(), "twivil-server-import-"));
const seededPath = join(dir, "seeded.db");
const absentPath = join(dir, "absent.db");
const originalPath = process.env.SQLITE_PATH;

const seed = new DatabaseSync(seededPath);
initDb(seed);
seed
	.prepare(
		"INSERT INTO viewers (channel, user_id, user, login, last_seen, bot, state, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
	)
	.run("c1", "u1", "alice", "alice", 1_700_000_000_000, 0, null, 1);
seed.close();
const seededBytes = readFileSync(seededPath);

async function importServerModules() {
	vi.resetModules();
	await import("./db.js");
	await import("./migrations.js");
	await import("./db-test-utils.js");
	await import("./viewers/sqlite-adapter.js");
	await import("./context.js");
	await import("../../hooks.server.js");
}

afterAll(() => {
	if (originalPath === undefined) delete process.env.SQLITE_PATH;
	else process.env.SQLITE_PATH = originalPath;
});

describe("server module imports", () => {
	it("leaves a seeded database unchanged", async () => {
		process.env.SQLITE_PATH = seededPath;

		await importServerModules();

		expect(readFileSync(seededPath)).toEqual(seededBytes);
	});

	it("does not create a database file", async () => {
		process.env.SQLITE_PATH = absentPath;

		await importServerModules();

		expect(existsSync(absentPath)).toBe(false);
	});
});
