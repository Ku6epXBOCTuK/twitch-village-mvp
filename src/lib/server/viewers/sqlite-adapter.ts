import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import * as v from "valibot";
import {
	parseViewerData,
	type ViewerData,
	type ViewerRecord,
	viewerDataSchema,
} from "#lib/domain/viewer-record.js";
import type { ViewersRepo } from "#lib/domain/viewers-repo.js";
import { logger } from "#lib/logger.js";

export const PROFILE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

type Row = Record<string, SQLOutputValue>;

function decode(row: Row): ViewerRecord | null {
	try {
		const data = parseViewerData(JSON.parse(String(row.data)) as unknown);
		return data ? { ...data, revision: Number(row.updated_at) } : null;
	} catch {
		return null;
	}
}

function decodeData(raw: string) {
	try {
		return parseViewerData(JSON.parse(raw) as unknown);
	} catch {
		return null;
	}
}

export function purgeViewers(
	db: DatabaseSync,
	channel: string,
	now: number = Date.now(),
): void {
	const rows = db
		.prepare("SELECT user_id, data FROM viewers WHERE channel = ?")
		.all(channel) as { user_id: string; data: string }[];
	const stale = rows.filter((row) => {
		const profile = decodeData(row.data);
		if (!profile) return true;
		if (profile.bot) return true;
		return now - profile.lastSeen > PROFILE_RETENTION_MS;
	});
	if (stale.length === 0) return;

	const remove = db.prepare(
		"DELETE FROM viewers WHERE channel = ? AND user_id = ?",
	);
	db.exec("BEGIN");
	try {
		for (const row of stale) remove.run(channel, row.user_id);
		db.exec("COMMIT");
	} catch (error) {
		db.exec("ROLLBACK");
		throw error;
	}
	logger.info(
		`[viewers] purged ${stale.length} profiles: ${stale
			.map((row) => row.user_id)
			.join(", ")}`,
	);
}

export class SqliteViewersRepo implements ViewersRepo {
	constructor(
		private readonly db: DatabaseSync,
		private readonly channel: string,
	) {}

	load(): ViewerRecord[] {
		const rows = this.db
			.prepare("SELECT data, updated_at FROM viewers WHERE channel = ?")
			.all(this.channel) as Row[];
		return rows.flatMap((row) => {
			const record = decode(row);
			return record ? [record] : [];
		});
	}

	get(userId: string): ViewerRecord | null {
		const row = this.db
			.prepare(
				"SELECT data, updated_at FROM viewers WHERE channel = ? AND user_id = ?",
			)
			.get(this.channel, userId) as Row | undefined;
		return row ? decode(row) : null;
	}

	upsert(records: ViewerData[]): void {
		if (records.length === 0) return;
		const seed = this.db.prepare(`
			INSERT INTO viewer_revisions (channel, revision)
			SELECT ?, COALESCE(MAX(updated_at), 0) FROM viewers WHERE channel = ?
			ON CONFLICT (channel) DO NOTHING
		`);
		const advance = this.db.prepare(
			"UPDATE viewer_revisions SET revision = revision + ? WHERE channel = ? RETURNING revision",
		);
		const insert = this.db.prepare(`
			INSERT INTO viewers (channel, user_id, data, updated_at)
			VALUES (?, ?, ?, ?)
			ON CONFLICT (channel, user_id) DO UPDATE SET
				data = excluded.data,
				updated_at = excluded.updated_at
		`);

		this.db.exec("BEGIN");
		try {
			seed.run(this.channel, this.channel);
			const row = advance.get(records.length, this.channel) as {
				revision: SQLOutputValue;
			};
			const base = Number(row.revision) - records.length;
			records.forEach((record, index) => {
				const data = v.parse(viewerDataSchema, record);
				insert.run(
					this.channel,
					data.userId,
					JSON.stringify(data),
					base + index + 1,
				);
			});
			this.db.exec("COMMIT");
		} catch (error) {
			this.db.exec("ROLLBACK");
			throw error;
		}
	}
}
