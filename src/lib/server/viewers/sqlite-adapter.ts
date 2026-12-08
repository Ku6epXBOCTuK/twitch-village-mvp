import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import * as v from "valibot";
import {
	type ViewerData,
	type ViewerRecord,
	viewerDataSchema,
} from "#lib/domain/viewer-record.js";
import { viewerStateSchema } from "#lib/domain/viewer-state.js";
import type { ViewersRepo } from "#lib/domain/viewers-repo.js";
import { describeError, logger } from "#lib/logger.js";

export const PROFILE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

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
			INSERT INTO viewers (channel, user_id, user, login, last_seen, bot, state, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (channel, user_id) DO UPDATE SET
				user = excluded.user,
				login = excluded.login,
				last_seen = excluded.last_seen,
				bot = excluded.bot,
				state = excluded.state,
				updated_at = excluded.updated_at,
				deleted_at = NULL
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
					data.user,
					data.login,
					data.lastSeen,
					data.bot ? 1 : 0,
					data.state === undefined ? null : JSON.stringify(data.state),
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
