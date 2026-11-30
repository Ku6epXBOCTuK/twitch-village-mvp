import { describe, expect, it } from "vitest";
import { loadServerConfig } from "./config.js";

describe("loadServerConfig", () => {
	it("loads channel and default db path", () => {
		expect(loadServerConfig({ TWITCH_CHANNEL: "chan" })).toEqual({
			dbPath: "data/app.db",
			channel: "chan",
		});
	});

	it("uses explicit sqlite path", () => {
		expect(
			loadServerConfig({ TWITCH_CHANNEL: "chan", SQLITE_PATH: "tmp/app.db" }),
		).toEqual({
			dbPath: "tmp/app.db",
			channel: "chan",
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
		});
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
