import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { err, ok, type Result } from "neverthrow";
import * as v from "valibot";
import type { GameStateRepo } from "#lib/domain/game-state-repo.js";
import {
	defaultPersistedState,
	type PersistedState,
	PERSISTED_STATE_VERSION,
	persistedStateInputSchema,
	seasonStateSchema,
	type SeasonState,
} from "#lib/domain/persisted-state.js";
import {
	mergeViewerData,
	type ViewerData,
	viewerDataSchema,
} from "#lib/domain/viewer-record.js";
import { VIEWER_TIMEOUT_MS } from "#lib/domain/viewer.js";
import { viewerStateSchema } from "#lib/domain/viewer-state.js";
import {
	type Failure,
	type StorageOperation,
	storageInvalid,
	storageUnavailable,
} from "#lib/failure.js";
import { describeError, logger } from "#lib/logger.js";

export const WRITE_ID_RETENTION_MS = 24 * 60 * 60 * 1000;

type Row = Record<string, SQLOutputValue>;

const VIEWER_COLUMNS =
	"user_id, user, login, last_seen, bot, state, updated_at";
const ACTIVE = "last_seen >= ? AND bot = 0";

function decodeViewerState(raw: string) {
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

function decodeViewer(row: Row): ViewerData | null {
	const result = v.safeParse(viewerDataSchema, {
		userId: String(row.user_id),
		user: String(row.user),
		login: String(row.login),
		lastSeen: Number(row.last_seen),
		bot: row.bot === 1 ? true : undefined,
		state:
			row.state === null ? undefined : decodeViewerState(String(row.state)),
	});
	if (!result.success) {
		logger.warn("[viewers] invalid stored profile, skipping", {
			userId: String(row.user_id),
		});
		return null;
	}
	return result.output;
}

function decodeSeason(raw: string): SeasonState {
	try {
		const result = v.safeParse(seasonStateSchema, JSON.parse(raw));
		if (result.success) return result.output;
	} catch {
		logger.warn("[game-state] invalid season JSON, using default");
		return defaultPersistedState().season;
	}
	logger.warn("[game-state] invalid season state, using default");
	return defaultPersistedState().season;
}

export class SqliteGameStateRepo implements GameStateRepo {
	constructor(
		private readonly db: DatabaseSync,
		private readonly channel: string,
		private readonly now: () => number = Date.now,
	) {}

	load(): Result<PersistedState, Failure> {
		return this.attempt("load", () => this.loadState());
	}

	save(
		state: PersistedState,
		writeId: string = crypto.randomUUID(),
	): Result<PersistedState, Failure> {
		const parsed = v.safeParse(persistedStateInputSchema, state);
		if (!parsed.success) return err(storageInvalid("save"));

		const seen = this.attempt("load", () =>
			this.db
				.prepare(
					"SELECT 1 FROM viewer_writes WHERE channel = ? AND write_id = ?",
				)
				.get(this.channel, writeId),
		);
		if (seen.isErr()) return err(seen.error);
		if (seen.value) return this.load();

		const now = this.now();
		const cutoff = now - VIEWER_TIMEOUT_MS;
		const active = parsed.output.viewers.filter(
			(viewer) => !viewer.bot && viewer.lastSeen >= cutoff,
		);

		const seed = this.db.prepare(`
			INSERT INTO viewer_revisions (channel, revision)
			SELECT ?, COALESCE(MAX(updated_at), 0) FROM viewers WHERE channel = ?
			ON CONFLICT (channel) DO NOTHING
		`);
		const advance = this.db.prepare(
			"UPDATE viewer_revisions SET revision = revision + ? WHERE channel = ? RETURNING revision",
		);
		const current = this.db.prepare(
			`SELECT ${VIEWER_COLUMNS} FROM viewers WHERE channel = ? AND user_id = ? AND ${ACTIVE}`,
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
		const remove = this.db.prepare(
			`DELETE FROM viewers WHERE channel = ? AND NOT (${ACTIVE})`,
		);
		const saveSeason = this.db.prepare(`
			INSERT INTO game_state (channel, state, updated_at)
			VALUES (?, ?, ?)
			ON CONFLICT (channel) DO UPDATE SET
				state = excluded.state,
				updated_at = excluded.updated_at
		`);
		const forget = this.db.prepare(
			"DELETE FROM viewer_writes WHERE expires_at < ?",
		);
		const remember = this.db.prepare(
			"INSERT INTO viewer_writes (channel, write_id, expires_at) VALUES (?, ?, ?)",
		);

		return this.attempt("save", () => {
			this.db.exec("BEGIN IMMEDIATE");
			try {
				const removed = remove.run(this.channel, cutoff);
				if (removed.changes > 0) {
					logger.info("[viewers] removed inactive profiles", {
						count: Number(removed.changes),
					});
				}
				seed.run(this.channel, this.channel);
				const row = advance.get(active.length, this.channel) as {
					revision: SQLOutputValue;
				};
				const base = Number(row.revision) - active.length;
				active.forEach((incoming, index) => {
					const storedRow = current.get(
						this.channel,
						incoming.userId,
						cutoff,
					) as Row | undefined;
					const merged = mergeViewerData(
						storedRow ? (decodeViewer(storedRow) ?? undefined) : undefined,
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
				saveSeason.run(this.channel, JSON.stringify(parsed.output.season), now);
				forget.run(now);
				remember.run(this.channel, writeId, now + WRITE_ID_RETENTION_MS);
				this.db.exec("COMMIT");
			} catch (error) {
				this.db.exec("ROLLBACK");
				throw error;
			}
			return this.loadState(cutoff);
		});
	}

	private attempt<T>(
		operation: StorageOperation,
		run: () => T,
	): Result<T, Failure> {
		try {
			return ok(run());
		} catch (cause) {
			logger.error("[game-state] storage operation failed", {
				operation,
				...describeError(cause),
			});
			return err(storageUnavailable(operation));
		}
	}

	private loadState(
		cutoff: number = this.now() - VIEWER_TIMEOUT_MS,
	): PersistedState {
		const seasonRow = this.db
			.prepare("SELECT state FROM game_state WHERE channel = ?")
			.get(this.channel) as { state: SQLOutputValue } | undefined;
		const season = seasonRow
			? decodeSeason(String(seasonRow.state))
			: defaultPersistedState().season;
		const rows = this.db
			.prepare(
				`SELECT ${VIEWER_COLUMNS} FROM viewers WHERE channel = ? AND ${ACTIVE}`,
			)
			.all(this.channel, cutoff) as Row[];
		return {
			version: PERSISTED_STATE_VERSION,
			season,
			viewers: rows.flatMap((row) => {
				const viewer = decodeViewer(row);
				return viewer ? [viewer] : [];
			}),
		};
	}
}
