import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerConfig } from "./config.js";
import { closeServerContext, getServerContext } from "./runtime.js";

const dir = mkdtempSync(join(tmpdir(), "twivil-runtime-"));
const first: ServerConfig = { dbPath: join(dir, "first.db"), channel: "c1" };
const secondPath: ServerConfig = {
	dbPath: join(dir, "second.db"),
	channel: "c1",
};
const secondChannel: ServerConfig = {
	dbPath: join(dir, "first.db"),
	channel: "c2",
};
const close = vi.spyOn(DatabaseSync.prototype, "close");

beforeEach(() => {
	close.mockClear();
	closeServerContext();
	close.mockClear();
});

afterAll(() => {
	closeServerContext();
	close.mockRestore();
});

describe("server runtime", () => {
	it("keeps one context across module re-imports", async () => {
		const context = getServerContext(first);

		vi.resetModules();
		const { getServerContext: reloaded } = await import("./runtime.js");

		expect(reloaded(first)).toBe(context);
		expect(close).not.toHaveBeenCalled();
	});

	it("closes the connection once and recreates the context", () => {
		const context = getServerContext(first);

		closeServerContext();
		closeServerContext();

		expect(close).toHaveBeenCalledTimes(1);
		expect(getServerContext(first)).not.toBe(context);
	});

	it("replaces the context when the database path changes", () => {
		const context = getServerContext(first);

		const replaced = getServerContext(secondPath);

		expect(replaced).not.toBe(context);
		expect(close).toHaveBeenCalledTimes(1);
		expect(getServerContext(secondPath)).toBe(replaced);
	});

	it("replaces the context when the channel changes", () => {
		const context = getServerContext(first);

		const replaced = getServerContext(secondChannel);

		expect(replaced).not.toBe(context);
		expect(close).toHaveBeenCalledTimes(1);
		expect(getServerContext(secondChannel)).toBe(replaced);
	});
});
