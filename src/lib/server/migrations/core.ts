import { createHash } from "node:crypto";
import type { DatabaseSync, SQLOutputValue } from "node:sqlite";

export interface Migration {
	version: number;
	name: string;
	up: string;
	down?: string;
}

export type MigrationFiles = Record<string, string>;

interface AppliedMigration {
	version: number;
	name: string;
	checksum: string;
}

interface DownFile {
	version: number;
	name: string;
	sql: string;
}

interface ReversibleMigration extends Migration {
	down: string;
}

const UP_FILE = /^(\d{3})_([a-z0-9_]+)\.sql$/;
const DOWN_FILE = /^(\d{3})_([a-z0-9_]+)\.down\.sql$/;

function basename(path: string): string {
	const parts = path.split(/[/\\]/);
	return parts[parts.length - 1] ?? path;
}

function checksum(sql: string): string {
	return createHash("sha256").update(sql).digest("hex");
}

function label(migration: Pick<Migration, "version" | "name">): string {
	return `${String(migration.version).padStart(3, "0")}_${migration.name}`;
}

export function collectMigrations(files: MigrationFiles): Migration[] {
	const byVersion = new Map<number, Migration>();
	const downFiles: DownFile[] = [];
	for (const [path, sql] of Object.entries(files)) {
		const filename = basename(path);
		const down = DOWN_FILE.exec(filename);
		if (down) {
			downFiles.push({ version: Number(down[1]), name: down[2], sql });
			continue;
		}
		const up = UP_FILE.exec(filename);
		if (!up) throw new Error(`[migrations] invalid filename: ${filename}`);
		const version = Number(up[1]);
		if (byVersion.has(version)) {
			throw new Error(`[migrations] duplicate version ${version}`);
		}
		byVersion.set(version, { version, name: up[2], up: sql });
	}
	for (const down of downFiles) {
		const migration = byVersion.get(down.version);
		if (!migration || migration.name !== down.name) {
			throw new Error(`[migrations] down file without up file: ${label(down)}`);
		}
		if (migration.down !== undefined) {
			throw new Error(`[migrations] duplicate down file: ${label(down)}`);
		}
		migration.down = down.sql;
	}
	return [...byVersion.values()].sort((a, b) => a.version - b.version);
}

function ensureLedger(db: DatabaseSync): void {
	db.exec(`
		CREATE TABLE IF NOT EXISTS schema_migrations (
			version INTEGER PRIMARY KEY,
			name TEXT NOT NULL,
			checksum TEXT NOT NULL,
			executed_at INTEGER NOT NULL
		)
	`);
}

function readApplied(db: DatabaseSync): AppliedMigration[] {
	const rows = db
		.prepare(
			"SELECT version, name, checksum FROM schema_migrations ORDER BY version",
		)
		.all() as Record<string, SQLOutputValue>[];
	return rows.map((row) => ({
		version: Number(row.version),
		name: String(row.name),
		checksum: String(row.checksum),
	}));
}

function verifyApplied(
	applied: AppliedMigration[],
	migrations: Migration[],
): void {
	const byVersion = new Map(
		migrations.map((migration) => [migration.version, migration]),
	);
	if (migrations.length > 0 && migrations[0].version !== 1) {
		throw new Error("[migrations] first migration must be version 1");
	}
	applied.forEach((row, index) => {
		if (row.version !== index + 1) {
			throw new Error(`[migrations] unexpected applied version ${row.version}`);
		}
		const migration = byVersion.get(row.version);
		if (!migration || migration.name !== row.name) {
			throw new Error(
				`[migrations] applied migration is missing: ${label(row)}`,
			);
		}
		if (checksum(migration.up) !== row.checksum) {
			throw new Error(`[migrations] applied migration changed: ${label(row)}`);
		}
	});
}

function transaction<T>(db: DatabaseSync, run: () => T): T {
	db.exec("BEGIN");
	try {
		const result = run();
		db.exec("COMMIT");
		return result;
	} catch (error) {
		db.exec("ROLLBACK");
		throw error;
	}
}

export function applyMigrations(
	db: DatabaseSync,
	files: MigrationFiles,
): string[] {
	const migrations = collectMigrations(files);
	ensureLedger(db);
	const applied = readApplied(db);
	verifyApplied(applied, migrations);
	const versions = new Set(applied.map((row) => row.version));
	const pending = migrations.filter(
		(migration) => !versions.has(migration.version),
	);
	if (pending.length === 0) return [];
	transaction(db, () => {
		const insert = db.prepare(
			"INSERT INTO schema_migrations (version, name, checksum, executed_at) VALUES (?, ?, ?, ?)",
		);
		for (const migration of pending) {
			db.exec(migration.up);
			insert.run(
				migration.version,
				migration.name,
				checksum(migration.up),
				Date.now(),
			);
		}
	});
	return pending.map(label);
}

export function rollbackMigrations(
	db: DatabaseSync,
	files: MigrationFiles,
	target: number,
): string[] {
	if (!Number.isInteger(target) || target < 0) {
		throw new Error(
			"[migrations] rollback target must be a non-negative integer",
		);
	}
	const migrations = collectMigrations(files);
	ensureLedger(db);
	const applied = readApplied(db);
	verifyApplied(applied, migrations);
	const byVersion = new Map(
		migrations.map((migration) => [migration.version, migration]),
	);
	const selected: ReversibleMigration[] = [];
	for (const row of [...applied].reverse()) {
		if (row.version <= target) continue;
		const migration = byVersion.get(row.version);
		if (!migration || migration.down === undefined) {
			throw new Error(`[migrations] no down migration for ${label(row)}`);
		}
		selected.push({
			version: migration.version,
			name: migration.name,
			up: migration.up,
			down: migration.down,
		});
	}
	if (selected.length === 0) return [];
	transaction(db, () => {
		const remove = db.prepare(
			"DELETE FROM schema_migrations WHERE version = ?",
		);
		for (const migration of selected) {
			db.exec(migration.down);
			remove.run(migration.version);
		}
	});
	return selected.map(label);
}
