import { TWITCH_CHANNEL } from "#lib/config/channel.js";
import type { ViewersRepo } from "#lib/domain/viewers-repo.js";
import { createDb } from "./db.js";
import { purgeViewers, SqliteViewersRepo } from "./viewers/sqlite-adapter.js";

export interface ServerContext {
	viewers(): ViewersRepo;
	[Symbol.dispose](): void;
}

export function createServerContext(): ServerContext {
	const db = createDb();
	purgeViewers(db, TWITCH_CHANNEL);
	let disposed = false;
	return {
		viewers: () => new SqliteViewersRepo(db, TWITCH_CHANNEL),
		[Symbol.dispose]() {
			if (disposed) return;
			disposed = true;
			db.close();
		},
	};
}
