import { describe, expect, it } from "vitest";
import { loadServerConfig } from "./config.js";

describe("loadServerConfig", () => {
	it("loads channel and default db path in local writer mode", () => {
		expect(loadServerConfig({ TWITCH_CHANNEL: "chan" })).toEqual({
			dbPath: "data/app.db",
			channel: "chan",
			writerAccess: { mode: "local" },
		});
	});

	it("uses explicit sqlite path", () => {
		expect(
			loadServerConfig({ TWITCH_CHANNEL: "chan", SQLITE_PATH: "tmp/app.db" }),
		).toEqual({
			dbPath: "tmp/app.db",
			channel: "chan",
			writerAccess: { mode: "local" },
		});
	});

	it("trims values", () => {
		expect(
			loadServerConfig({
				TWITCH_CHANNEL: " chan ",
				SQLITE_PATH: " tmp/app.db ",
			}),
		).toEqual({
			dbPath: "tmp/app.db",
			channel: "chan",
			writerAccess: { mode: "local" },
		});
	});

	it("enables protected writer mode for a token", () => {
		expect(
			loadServerConfig({ TWITCH_CHANNEL: "chan", OVERLAY_TOKEN: " secret " }),
		).toEqual({
			dbPath: "data/app.db",
			channel: "chan",
			writerAccess: { mode: "token", token: "secret" },
		});
	});

	it("treats an empty token as local use", () => {
		expect(
			loadServerConfig({ TWITCH_CHANNEL: "chan", OVERLAY_TOKEN: "   " }),
		).toMatchObject({ writerAccess: { mode: "local" } });
	});

	it("fails fast when channel is missing", () => {
		expect(() => loadServerConfig({})).toThrowError(/TWITCH_CHANNEL/);
	});

	it("fails fast when channel is empty", () => {
		expect(() => loadServerConfig({ TWITCH_CHANNEL: "   " })).toThrowError(
			/TWITCH_CHANNEL/,
		);
	});
});
