import { OVERLAY_TOKEN, SQLITE_PATH, TWITCH_CHANNEL } from "$app/env/private";

export type WriterAccess =
	| { readonly mode: "local" }
	| { readonly mode: "token"; readonly token: string };

export interface ServerConfig {
	readonly dbPath: string;
	readonly channel: string;
	readonly writerAccess: WriterAccess;
}

export type ServerEnv = Pick<
	typeof import("$app/env/private"),
	"TWITCH_CHANNEL" | "SQLITE_PATH" | "OVERLAY_TOKEN"
>;

export function loadServerConfig(
	env: ServerEnv = { TWITCH_CHANNEL, SQLITE_PATH, OVERLAY_TOKEN },
): ServerConfig {
	const token = env.OVERLAY_TOKEN;
	const writerAccess: WriterAccess = token
		? { mode: "token", token }
		: { mode: "local" };
	return {
		dbPath: env.SQLITE_PATH,
		channel: env.TWITCH_CHANNEL,
		writerAccess,
	};
}
