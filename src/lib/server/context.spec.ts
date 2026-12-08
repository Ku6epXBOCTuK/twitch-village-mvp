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
const OTHER_WRITE = "other-write";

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

	it("does not purge stale viewers on creation", () => {
		const path = join(dir, "no-purge.db");
		const channel = "c1";
		const seed = createServerContext({
			dbPath: path,
			channel,
			writerAccess: local,
		});
		seed.viewers().upsert(
			[
				{
					userId: "old",
					user: "old",
					login: "old",
					lastSeen: 1,
				},
			],
			WRITE,
		);
		seed[Symbol.dispose]();

		using context = createServerContext({
			dbPath: path,
			channel,
			writerAccess: local,
		});
		expect(read(context.viewers(), "old")).toEqual(
			expect.objectContaining({ userId: "old" }),
		);
	});

	it("purges stale viewers for its channel on demand", () => {
		const path = join(dir, "purge.db");
		const now = 1_700_000_000_000;
		const seed = createServerContext({
			dbPath: path,
			channel: "c1",
			writerAccess: local,
		});
		seed.viewers().upsert(
			[
				{
					userId: "fresh",
					user: "fresh",
					login: "fresh",
					lastSeen: now - 1_000,
				},
				{
					userId: "old",
					user: "old",
					login: "old",
					lastSeen: 1,
				},
			],
			WRITE,
		);
		seed[Symbol.dispose]();

		const other = createServerContext({
			dbPath: path,
			channel: "c2",
			writerAccess: local,
		});
		other.viewers().upsert(
			[
				{
					userId: "other-old",
					user: "other",
					login: "other",
					lastSeen: 1,
				},
			],
			OTHER_WRITE,
		);
		other[Symbol.dispose]();

		using context = createServerContext({
			dbPath: path,
			channel: "c1",
			writerAccess: local,
		});
		context.purgeStaleViewers(now);

		expect(read(context.viewers(), "fresh")).toEqual(
			expect.objectContaining({ userId: "fresh" }),
		);
		expect(read(context.viewers(), "old")).toBeNull();

		using otherAfter = createServerContext({
			dbPath: path,
			channel: "c2",
			writerAccess: local,
		});
		expect(read(otherAfter.viewers(), "other-old")).toEqual(
			expect.objectContaining({ userId: "other-old" }),
		);
	});

	it("compacts archived viewers only on demand", () => {
		const path = join(dir, "compact.db");
		const seed = createServerContext({
			dbPath: path,
			channel: "c1",
			writerAccess: local,
		});
		seed.viewers().upsert(
			[
				{
					userId: "old",
					user: "old",
					login: "old",
					lastSeen: 1,
				},
			],
			WRITE,
		);
		seed[Symbol.dispose]();

		const now = 1_700_000_000_000;
		using context = createServerContext({
			dbPath: path,
			channel: "c1",
			writerAccess: local,
		});
		context.purgeStaleViewers(now);
		expect(read(context.viewers(), "old")).toBeNull();

		context.compactViewers(now + 1);
		const db = new DatabaseSync(path);
		const count = (
			db.prepare("SELECT COUNT(*) AS count FROM viewers").get() as {
				count: number;
			}
		).count;
		db.close();
		expect(count).toBe(0);
	});
});
