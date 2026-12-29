import type { GameStateRepo } from "#lib/domain/game-state-repo.js";
import { SqliteCommandGate } from "./chat/cooldowns.js";
import { type ChatGateway, createChatGateway } from "./chat/gateway.js";
import type { ServerConfig } from "./config.js";
import { createDb } from "./db.js";
import { SqliteDonorsRepo } from "./donors/sqlite-adapter.js";
import { SqliteGameStateRepo } from "./game-state/sqlite-adapter.js";

export interface ServerContext {
	readonly config: Readonly<ServerConfig>;
	readonly chat: ChatGateway;
	gameState(): GameStateRepo;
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
		gameState: () => new SqliteGameStateRepo(db, config.channel),
		[Symbol.dispose]() {
			if (disposed) return;
			disposed = true;
			chat[Symbol.dispose]();
			db.close();
		},
	};
}
