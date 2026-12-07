import type { ViewersRepo } from "#lib/domain/viewers-repo.js";
import { SqliteCommandGate } from "./chat/cooldowns.js";
import { type ChatGateway, createChatGateway } from "./chat/gateway.js";
import type { ServerConfig } from "./config.js";
import { createDb } from "./db.js";
import { SqliteDonorsRepo } from "./donors/sqlite-adapter.js";
import {
	compactViewers,
	purgeViewers,
	SqliteViewersRepo,
} from "./viewers/sqlite-adapter.js";

export interface ServerContext {
	readonly config: Readonly<ServerConfig>;
	readonly chat: ChatGateway;
	viewers(): ViewersRepo;
	purgeStaleViewers(now?: number): void;
	compactViewers(before: number): void;
	[Symbol.dispose](): void;
}

export function createServerContext(config: ServerConfig): ServerContext {
	const db = createDb(config.dbPath);
	const donors = new SqliteDonorsRepo(db, config.channel);
	const gate = new SqliteCommandGate(db, config.channel);
	const chat = createChatGateway({
		channel: config.channel,
		donors,
		gate,
	});
	let disposed = false;
	return {
		config,
		chat,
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
			chat[Symbol.dispose]();
			db.close();
		},
	};
}
