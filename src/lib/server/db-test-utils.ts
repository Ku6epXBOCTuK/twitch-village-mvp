import type { DatabaseSync } from "node:sqlite";
import { runMigrations } from "./migrations.js";

export function initDb(db: DatabaseSync): void {
	runMigrations(db);
}
