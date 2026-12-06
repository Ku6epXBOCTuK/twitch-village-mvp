import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import type {
	CommandGate,
	CooldownCheck,
	CooldownId,
	CooldownPolicy,
} from "#lib/domain/chat-policy.js";

export class SqliteCommandGate implements CommandGate {
	constructor(
		private readonly db: DatabaseSync,
		private readonly channel: string,
		private readonly now: () => number = Date.now,
	) {}

	tryAcquire(
		id: CooldownId,
		policy: CooldownPolicy,
		userId: string,
		isMod: boolean,
	): CooldownCheck {
		if (policy.exemptMods === true && isMod) {
			return { ok: true, remainingMs: 0 };
		}

		const subject = policy.scope === "global" ? "*" : userId;
		const current = this.now();
		this.db.exec("BEGIN IMMEDIATE");
		let result: CooldownCheck;
		try {
			const row = this.db
				.prepare(
					`SELECT ready_at FROM command_cooldowns
					WHERE channel = ? AND cooldown_id = ? AND subject = ?`,
				)
				.get(this.channel, id, subject) as
				| { ready_at: SQLOutputValue }
				| undefined;
			const readyAt = row === undefined ? 0 : Number(row.ready_at);
			if (readyAt > current) {
				result = { ok: false, remainingMs: readyAt - current };
			} else {
				this.db
					.prepare(
						`INSERT INTO command_cooldowns (channel, cooldown_id, subject, ready_at)
						VALUES (?, ?, ?, ?)
						ON CONFLICT (channel, cooldown_id, subject)
						DO UPDATE SET ready_at = excluded.ready_at`,
					)
					.run(this.channel, id, subject, current + policy.durationMs);
				result = { ok: true, remainingMs: 0 };
			}
			this.db.exec("COMMIT");
		} catch (error) {
			this.db.exec("ROLLBACK");
			throw error;
		}
		return result;
	}
}
