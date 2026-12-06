import type { ViewersRepo } from "#lib/domain/viewers-repo.js";
import type { ServerConfig } from "./config.js";
import { createDb } from "./db.js";
import {
	compactViewers,
	purgeViewers,
	SqliteViewersRepo,
} from "./viewers/sqlite-adapter.js";

export interface ServerContext {
	readonly config: Readonly<ServerConfig>;
	viewers(): ViewersRepo;
	purgeStaleViewers(now?: number): void;
	compactViewers(before: number): void;
	[Symbol.dispose](): void;
}

export function createServerContext(config: ServerConfig): ServerContext {
	const db = createDb(config.dbPath);
	let disposed = false;
	return {
		config,
		viewers: () => new SqliteViewersRepo(db, config.channel),
		purgeStaleViewers(now) {
			purgeViewers(db, config.channel, now);
		},
		compactViewers(before) {
			compactViewers(db, config.channel, before);
		},
		[Symbol.dispose]() {
			if (disposed) return;
			disposed = true;
			db.close();
		},
	};
}
