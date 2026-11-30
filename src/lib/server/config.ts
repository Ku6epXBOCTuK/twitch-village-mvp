import { SQLITE_PATH, TWITCH_CHANNEL } from "$app/env/private";

export interface ServerConfig {
	readonly dbPath: string;
	readonly channel: string;
}

interface EnvSource {
	TWITCH_CHANNEL?: string;
	SQLITE_PATH?: string;
}

export function loadServerConfig(env?: EnvSource): ServerConfig {
	const source = env ?? { TWITCH_CHANNEL, SQLITE_PATH };
	const channel = source.TWITCH_CHANNEL?.trim();
	if (!channel) {
		throw new Error(
			"TWITCH_CHANNEL is required. Set it in .env or process environment.",
		);
	}

	const dbPath = source.SQLITE_PATH?.trim() || "data/app.db";
	return { dbPath, channel };
}
