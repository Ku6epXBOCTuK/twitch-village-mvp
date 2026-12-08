import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ViewersRepo } from "#lib/domain/viewers-repo.js";
import type { ServerConfig } from "./config.js";
import { createServerContext } from "./context.js";

const dir = mkdtempSync(join(tmpdir(), "twivil-context-"));
const local = { mode: "local" } as const;
const WRITE = "test-write";

const config = (name: string, channel = "c1"): ServerConfig => ({
	dbPath: join(dir, name),
	channel,
	writerAccess: local,
});

const read = (repo: ViewersRepo, userId: string) => {
	const result = repo.get(userId);
	if (result.isErr()) throw result.error;
	return result.value;
};

describe("createServerContext", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("gives request repositories one shared connection", () => {
		using context = createServerContext(config("context.db"));
		const first = context.viewers();
		const second = context.viewers();
		const now = Date.now();

		first.upsert(
			[
				{
					userId: "u1",
					user: "alice",
					login: "alice",
					lastSeen: now,
				},
			],
			WRITE,
		);

		expect(read(second, "u1")).toEqual(
			expect.objectContaining({ user: "alice" }),
		);
	});

	it("closes the connection once on disposal", () => {
		const close = vi.spyOn(DatabaseSync.prototype, "close");
		const context = createServerContext(config("dispose.db"));

		context[Symbol.dispose]();
		context[Symbol.dispose]();

		expect(close).toHaveBeenCalledTimes(1);
	});
});
