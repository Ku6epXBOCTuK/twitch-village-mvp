import { describe, expect, it } from "vitest";
import { SQLITE_PATH, TWITCH_CHANNEL } from "$app/env/private";
import { loadServerConfig, type ServerEnv } from "./config.js";

const env = (overrides: Partial<ServerEnv> = {}): ServerEnv => ({
	TWITCH_CHANNEL: "chan",
	SQLITE_PATH: "data/app.db",
	OVERLAY_TOKEN: undefined,
	...overrides,
});

describe("loadServerConfig", () => {
	it("maps validated values to server config", () => {
		expect(loadServerConfig(env())).toEqual({
			dbPath: "data/app.db",
			channel: "chan",
			writerAccess: { mode: "local" },
		});
	});

	it("keeps an explicit sqlite path", () => {
		expect(loadServerConfig(env({ SQLITE_PATH: "tmp/app.db" }))).toEqual({
			dbPath: "tmp/app.db",
			channel: "chan",
			writerAccess: { mode: "local" },
		});
	});

	it("enables protected writer mode for a token", () => {
		expect(loadServerConfig(env({ OVERLAY_TOKEN: "secret" }))).toEqual({
			dbPath: "data/app.db",
			channel: "chan",
			writerAccess: { mode: "token", token: "secret" },
		});
	});

	it("uses local writer mode without a token", () => {
		expect(loadServerConfig(env()).writerAccess).toEqual({ mode: "local" });
	});

	it("reads the generated environment by default", () => {
		const config = loadServerConfig();
		expect(config.channel).toBe(TWITCH_CHANNEL);
		expect(config.dbPath).toBe(SQLITE_PATH);
	});
});
