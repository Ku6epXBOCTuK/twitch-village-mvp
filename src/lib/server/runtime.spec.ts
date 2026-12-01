import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerConfig } from "./config.js";
import { closeServerContext, initServerContext } from "./runtime.js";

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
		const context = initServerContext(first);

		vi.resetModules();
		const { initServerContext: reloaded } = await import("./runtime.js");

		expect(reloaded(first)).toBe(context);
		expect(close).not.toHaveBeenCalled();
	});

	it("closes the connection once and recreates the context", () => {
		const context = initServerContext(first);

		closeServerContext();
		closeServerContext();

		expect(close).toHaveBeenCalledTimes(1);
		expect(initServerContext(first)).not.toBe(context);
	});

	it("returns the existing context for the same config", () => {
		const context = initServerContext(first);

		expect(initServerContext(first)).toBe(context);
		expect(close).not.toHaveBeenCalled();
	});

	it("rejects reinitialization with a different database path", () => {
		initServerContext(first);

		expect(() => initServerContext(secondPath)).toThrow(/different config/i);
		expect(close).not.toHaveBeenCalled();
	});

	it("rejects reinitialization with a different channel", () => {
		initServerContext(first);

		expect(() => initServerContext(secondChannel)).toThrow(/different config/i);
		expect(close).not.toHaveBeenCalled();
	});
});
