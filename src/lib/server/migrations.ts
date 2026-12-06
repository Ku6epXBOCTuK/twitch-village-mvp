import type { DatabaseSync } from "node:sqlite";
import { logger } from "#lib/logger.js";
import { applyMigrations, type MigrationFiles } from "./migrations/core.js";

const FILES: MigrationFiles = import.meta.glob<string>("./migrations/*.sql", {
	query: "?raw",
	import: "default",
	eager: true,
});

export function runMigrations(db: DatabaseSync): void {
	const applied = applyMigrations(db, FILES);
	if (applied.length === 0) return;
	logger.info(`[migrations] applied ${applied.join(", ")}`);
}
