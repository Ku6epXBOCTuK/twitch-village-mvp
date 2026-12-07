import type { DatabaseSync } from "node:sqlite";
import {
	type DonorLogin,
	type DonorRegistry,
	parseDonorLogin,
} from "#lib/domain/donors.js";

export class SqliteDonorsRepo implements DonorRegistry {
	constructor(
		private readonly db: DatabaseSync,
		private readonly channel: string,
	) {}

	has(raw: DonorLogin): boolean {
		const login = parseDonorLogin(raw);
		if (login === null) return false;
		return (
			this.db
				.prepare(
					"SELECT 1 AS present FROM donors WHERE channel = ? AND login = ?",
				)
				.get(this.channel, login) !== undefined
		);
	}

	add(raw: DonorLogin): void {
		const login = parseDonorLogin(raw);
		if (login === null) return;
		this.db
			.prepare("INSERT OR IGNORE INTO donors (channel, login) VALUES (?, ?)")
			.run(this.channel, login);
	}

	remove(raw: DonorLogin): void {
		const login = parseDonorLogin(raw);
		if (login === null) return;
		this.db
			.prepare("DELETE FROM donors WHERE channel = ? AND login = ?")
			.run(this.channel, login);
	}
}
