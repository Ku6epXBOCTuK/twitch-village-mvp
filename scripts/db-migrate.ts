import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
	applyMigrations,
	type MigrationFiles,
	rollbackMigrations,
} from "../src/lib/server/migrations/core.ts";

const [, , command = "up", rawTarget] = process.argv;
const dbPath = process.env.SQLITE_PATH?.trim();
if (!dbPath) throw new Error("SQLITE_PATH is required");

const dir = join(process.cwd(), "src/lib/server/migrations");
const files: MigrationFiles = {};
for (const name of readdirSync(dir)) {
	if (name.endsWith(".sql"))
		files[name] = readFileSync(join(dir, name), "utf8");
}

const db = new DatabaseSync(dbPath);
try {
	if (command === "up") {
		const applied = applyMigrations(db, files);
		if (applied.length > 0) process.stdout.write(`${applied.join("\n")}\n`);
	} else if (command === "down") {
		const target = Number(rawTarget);
		if (!Number.isInteger(target) || target < 0) {
			throw new Error("down needs a non-negative target version");
		}
		const rolledBack = rollbackMigrations(db, files, target);
		if (rolledBack.length > 0)
			process.stdout.write(`${rolledBack.join("\n")}\n`);
	} else {
		throw new Error(`unknown command: ${command}`);
	}
} finally {
	db.close();
}
