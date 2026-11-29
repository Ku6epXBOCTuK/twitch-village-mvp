import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeServerContext, getServerContext } from "./runtime.js";

const dir = mkdtempSync(join(tmpdir(), "twivil-runtime-"));
const firstPath = join(dir, "first.db");
const secondPath = join(dir, "second.db");
const originalPath = process.env.SQLITE_PATH;
const close = vi.spyOn(DatabaseSync.prototype, "close");

beforeEach(() => {
	process.env.SQLITE_PATH = firstPath;
	close.mockClear();
	closeServerContext();
	close.mockClear();
});

afterAll(() => {
	closeServerContext();
	close.mockRestore();
	if (originalPath === undefined) delete process.env.SQLITE_PATH;
	else process.env.SQLITE_PATH = originalPath;
});

describe("server runtime", () => {
	it("keeps one context across module re-imports", async () => {
		const first = getServerContext();

		vi.resetModules();
		const { getServerContext: reloaded } = await import("./runtime.js");

		expect(reloaded()).toBe(first);
		expect(close).not.toHaveBeenCalled();
	});

	it("closes the connection once and recreates the context", () => {
		const first = getServerContext();

		closeServerContext();
		closeServerContext();

		expect(close).toHaveBeenCalledTimes(1);
		expect(getServerContext()).not.toBe(first);
	});

	it("replaces the context when the database path changes", () => {
		const first = getServerContext();
		process.env.SQLITE_PATH = secondPath;

		const second = getServerContext();

		expect(second).not.toBe(first);
		expect(close).toHaveBeenCalledTimes(1);
		expect(getServerContext()).toBe(second);
	});
});
