import { TWITCH_CHANNEL } from "#lib/config/channel.js";
import type { ViewersRepo } from "#lib/domain/viewers-repo.js";
import { createDb } from "./db.js";
import { purgeViewers, SqliteViewersRepo } from "./viewers/sqlite-adapter.js";

export interface ServerContext {
	viewers(): ViewersRepo;
}

export function createServerContext(): ServerContext {
	const db = createDb();
	purgeViewers(db, TWITCH_CHANNEL);
	return { viewers: () => new SqliteViewersRepo(db, TWITCH_CHANNEL) };
}
