import { OVERLAY_TOKEN, SQLITE_PATH, TWITCH_CHANNEL } from "$app/env/private";

export type WriterAccess =
	| { readonly mode: "local" }
	| { readonly mode: "token"; readonly token: string };

export interface ServerConfig {
	readonly dbPath: string;
	readonly channel: string;
	readonly writerAccess: WriterAccess;
}

interface EnvSource {
	TWITCH_CHANNEL?: string;
	SQLITE_PATH?: string;
	OVERLAY_TOKEN?: string;
}

export function loadServerConfig(env?: EnvSource): ServerConfig {
	const source = env ?? {
		TWITCH_CHANNEL,
		SQLITE_PATH,
		OVERLAY_TOKEN,
	};
	const channel = source.TWITCH_CHANNEL?.trim();
	if (!channel) {
		throw new Error(
			"TWITCH_CHANNEL is required. Set it in .env or process environment.",
		);
	}

	const dbPath = source.SQLITE_PATH?.trim() || "data/app.db";
	const token = source.OVERLAY_TOKEN?.trim();
	const writerAccess: WriterAccess = token
		? { mode: "token", token }
		: { mode: "local" };
	return {
		dbPath,
		channel,
		writerAccess,
	};
}
