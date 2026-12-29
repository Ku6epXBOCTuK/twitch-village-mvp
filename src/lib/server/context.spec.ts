import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultPersistedState } from "#lib/domain/persisted-state.js";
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

describe("createServerContext", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("gives request repositories one shared connection", () => {
		using context = createServerContext(config("context.db"));
		const first = context.gameState();
		const second = context.gameState();
		const now = Date.now();

		first.save(
			{
				...defaultPersistedState(),
				season: { current: "winter" },
				viewers: [
					{
						userId: "u1",
						user: "alice",
						login: "alice",
						lastSeen: now,
					},
				],
			},
			WRITE,
		);

		const loaded = second.load();
		if (loaded.isErr()) throw loaded.error;
		expect(loaded.value.season).toEqual({ current: "winter" });
		expect(loaded.value.viewers).toEqual([
			expect.objectContaining({ user: "alice" }),
		]);
	});

	it("closes the connection once on disposal", () => {
		const close = vi.spyOn(DatabaseSync.prototype, "close");
		const context = createServerContext(config("dispose.db"));

		context[Symbol.dispose]();
		context[Symbol.dispose]();

		expect(close).toHaveBeenCalledTimes(1);
	});
});
