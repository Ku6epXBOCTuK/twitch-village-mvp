import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { parseViewerProfile } from "#lib/domain/viewer.js";
import {
	toViewerProfile,
	type ViewerRecord,
} from "#lib/domain/viewer-record.js";
import { logger } from "#lib/logger.js";
import type { ViewersRepo } from "./port.js";

export const PROFILE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

type Row = Record<string, SQLOutputValue>;

function decode(row: Row): ViewerRecord | null {
	try {
		const profile = parseViewerProfile(JSON.parse(String(row.data)) as unknown);
		return profile ? { ...profile, updatedAt: Number(row.updated_at) } : null;
	} catch {
		return null;
	}
}

function decodeData(raw: string) {
	try {
		return parseViewerProfile(JSON.parse(raw) as unknown);
	} catch {
		return null;
	}
}

export class SqliteViewersRepo implements ViewersRepo {
	constructor(
		private readonly db: DatabaseSync,
		private readonly channel: string,
		private readonly now: () => number = Date.now,
	) {
		this.purge();
	}

	purge(): void {
		const rows = this.db
			.prepare("SELECT user_id, data FROM viewers WHERE channel = ?")
			.all(this.channel) as { user_id: string; data: string }[];
		const now = this.now();
		const stale = rows.filter((row) => {
			const profile = decodeData(row.data);
			if (!profile) return true;
			if (profile.bot) return true;
			return now - profile.lastSeen > PROFILE_RETENTION_MS;
		});
		if (stale.length === 0) return;

		const remove = this.db.prepare(
			"DELETE FROM viewers WHERE channel = ? AND user_id = ?",
		);
		this.db.exec("BEGIN");
		try {
			for (const row of stale) remove.run(this.channel, row.user_id);
			this.db.exec("COMMIT");
		} catch (error) {
			this.db.exec("ROLLBACK");
			throw error;
		}
		logger.info(
			`[viewers] purged ${stale.length} profiles: ${stale
				.map((row) => row.user_id)
				.join(", ")}`,
		);
	}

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

	upsert(records: ViewerRecord[]): void {
		if (records.length === 0) return;
		const insert = this.db.prepare(`
			INSERT INTO viewers (channel, user_id, data, updated_at)
			VALUES (?, ?, ?, ?)
			ON CONFLICT (channel, user_id) DO UPDATE SET
				data = excluded.data,
				updated_at = excluded.updated_at
			WHERE excluded.updated_at >= viewers.updated_at
		`);

		this.db.exec("BEGIN");
		try {
			for (const record of records) {
				const profile = toViewerProfile(record);
				insert.run(
					this.channel,
					profile.userId,
					JSON.stringify(profile),
					record.updatedAt,
				);
			}
			this.db.exec("COMMIT");
		} catch (error) {
			this.db.exec("ROLLBACK");
			throw error;
		}
	}
}
