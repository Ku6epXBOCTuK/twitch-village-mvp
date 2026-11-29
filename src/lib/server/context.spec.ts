import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createServerContext } from "./context.js";

const dir = mkdtempSync(join(tmpdir(), "twivil-context-"));
const originalPath = process.env.SQLITE_PATH;

afterAll(() => {
	if (originalPath === undefined) delete process.env.SQLITE_PATH;
	else process.env.SQLITE_PATH = originalPath;
});

describe("createServerContext", () => {
	it("gives request repositories one shared connection", () => {
		process.env.SQLITE_PATH = join(dir, "context.db");
		const context = createServerContext();
		const first = context.viewers();
		const second = context.viewers();
		const now = Date.now();

		first.upsert([
			{
				userId: "u1",
				user: "alice",
				login: "alice",
				lastSeen: now,
				updatedAt: now,
			},
		]);

		expect(second.get("u1")).toEqual(
			expect.objectContaining({ user: "alice" }),
		);
	});

	it("closes the connection once on disposal", () => {
		process.env.SQLITE_PATH = join(dir, "dispose.db");
		const close = vi.spyOn(DatabaseSync.prototype, "close");
		const context = createServerContext();

		context[Symbol.dispose]();
		context[Symbol.dispose]();

		expect(close).toHaveBeenCalledTimes(1);
		close.mockRestore();
	});
});
