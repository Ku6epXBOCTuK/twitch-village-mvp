import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import * as v from "valibot";
import {
	mergeViewerData,
	type ViewerData,
	type ViewerRecord,
	viewerDataSchema,
} from "#lib/domain/viewer-record.js";
import { viewerStateSchema } from "#lib/domain/viewer-state.js";
import type { ViewersRepo } from "#lib/domain/viewers-repo.js";
import { describeError, logger } from "#lib/logger.js";

export const PROFILE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
export const WRITE_ID_RETENTION_MS = 24 * 60 * 60 * 1000;

type Row = Record<string, SQLOutputValue>;

const SELECT_COLUMNS =
	"user_id, user, login, last_seen, bot, state, updated_at";

function decodeState(raw: string) {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch (cause) {
		logger.warn(
			"[viewers] invalid state JSON, keeping profile without it",
			describeError(cause),
		);
		return undefined;
	}
	const result = v.safeParse(viewerStateSchema, parsed);
	if (!result.success) {
		logger.warn("[viewers] invalid state, keeping profile without it", {
			issues: result.issues.map((issue) => ({
				message: issue.message,
				path: issue.path?.map((item) => String(item.key)),
			})),
		});
		return undefined;
	}
	return result.output;
}

function decode(row: Row): ViewerRecord {
	return {
		userId: String(row.user_id),
		user: String(row.user),
		login: String(row.login),
		lastSeen: Number(row.last_seen),
		bot: row.bot === 1 ? true : undefined,
		state: row.state === null ? undefined : decodeState(String(row.state)),
		revision: Number(row.updated_at),
	};
}

export function purgeViewers(
	db: DatabaseSync,
	channel: string,
	now: number = Date.now(),
): void {
	const result = db
		.prepare(`
			UPDATE viewers
			SET deleted_at = ?
			WHERE channel = ?
				AND deleted_at IS NULL
				AND last_seen IS NOT NULL
				AND (last_seen < ? OR bot = 1)
		`)
		.run(now, channel, now - PROFILE_RETENTION_MS);
	if (result.changes === 0) return;
	logger.info("[viewers] archived profiles", { count: Number(result.changes) });
}

export function compactViewers(
	db: DatabaseSync,
	channel: string,
	before: number,
): void {
	const result = db
		.prepare(
			"DELETE FROM viewers WHERE channel = ? AND deleted_at IS NOT NULL AND deleted_at < ?",
		)
		.run(channel, before);
	if (result.changes === 0) return;
	logger.info("[viewers] compacted profiles", {
		count: Number(result.changes),
	});
}

export class SqliteViewersRepo implements ViewersRepo {
	constructor(
		private readonly db: DatabaseSync,
		private readonly channel: string,
	) {}

	load(): ViewerRecord[] {
		const rows = this.db
			.prepare(
				`SELECT ${SELECT_COLUMNS} FROM viewers WHERE channel = ? AND deleted_at IS NULL`,
			)
			.all(this.channel) as Row[];
		return rows.map(decode);
	}

	get(userId: string): ViewerRecord | null {
		const row = this.db
			.prepare(
				`SELECT ${SELECT_COLUMNS} FROM viewers
				WHERE channel = ? AND user_id = ? AND deleted_at IS NULL`,
			)
			.get(this.channel, userId) as Row | undefined;
		return row ? decode(row) : null;
	}

	upsert(
		records: ViewerData[],
		writeId: string = crypto.randomUUID(),
	): ViewerRecord[] {
		const data = records.map((record) => v.parse(viewerDataSchema, record));
		if (data.length === 0) return this.load();

		const seen = this.db
			.prepare("SELECT 1 FROM viewer_writes WHERE channel = ? AND write_id = ?")
			.get(this.channel, writeId);
		if (seen) return this.load();

		const seed = this.db.prepare(`
			INSERT INTO viewer_revisions (channel, revision)
			SELECT ?, COALESCE(MAX(updated_at), 0) FROM viewers WHERE channel = ?
			ON CONFLICT (channel) DO NOTHING
		`);
		const advance = this.db.prepare(
			"UPDATE viewer_revisions SET revision = revision + ? WHERE channel = ? RETURNING revision",
		);
		const current = this.db.prepare(
			`SELECT ${SELECT_COLUMNS}, deleted_at FROM viewers WHERE channel = ? AND user_id = ?`,
		);
		const insert = this.db.prepare(`
			INSERT INTO viewers (channel, user_id, user, login, last_seen, bot, state, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (channel, user_id) DO UPDATE SET
				user = excluded.user,
				login = excluded.login,
				last_seen = excluded.last_seen,
				bot = excluded.bot,
				state = excluded.state,
				updated_at = excluded.updated_at
		`);
		const forget = this.db.prepare(
			"DELETE FROM viewer_writes WHERE expires_at < ?",
		);
		const remember = this.db.prepare(
			"INSERT INTO viewer_writes (channel, write_id, expires_at) VALUES (?, ?, ?)",
		);

		this.db.exec("BEGIN IMMEDIATE");
		try {
			seed.run(this.channel, this.channel);
			const row = advance.get(data.length, this.channel) as {
				revision: SQLOutputValue;
			};
			const base = Number(row.revision) - data.length;
			const now = Date.now();
			data.forEach((incoming, index) => {
				const storedRow = current.get(this.channel, incoming.userId) as
					| Row
					| undefined;
				if (storedRow && storedRow.deleted_at !== null) return;
				const merged = mergeViewerData(
					storedRow ? decode(storedRow) : undefined,
					incoming,
				);
				insert.run(
					this.channel,
					merged.userId,
					merged.user,
					merged.login,
					merged.lastSeen,
					merged.bot ? 1 : 0,
					merged.state === undefined ? null : JSON.stringify(merged.state),
					base + index + 1,
				);
			});
			forget.run(now);
			remember.run(this.channel, writeId, now + WRITE_ID_RETENTION_MS);
			this.db.exec("COMMIT");
		} catch (error) {
			this.db.exec("ROLLBACK");
			throw error;
		}
		return this.load();
	}
}
