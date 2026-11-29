import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { logger } from "#lib/logger.js";
import { initSchema } from "./schema.js";

export function resolveDbPath(): string {
	return process.env.SQLITE_PATH || "data/app.db";
}

export function createDb(path = resolveDbPath()): DatabaseSync {
	mkdirSync(dirname(path), { recursive: true });
	const db = new DatabaseSync(path);
	initSchema(db);
	logger.info(`[db] opened ${path}`);
	return db;
}
