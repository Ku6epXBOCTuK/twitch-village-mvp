import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { COMMANDS } from "#lib/domain/chat-command.js";
import type { CooldownPolicy } from "#lib/domain/chat-policy.js";
import { initDb } from "../db-test-utils.js";
import { SqliteCommandGate } from "./cooldowns.js";

function cooldownPolicy(id: string): CooldownPolicy {
	for (const command of Object.values(COMMANDS)) {
		const cooldown = command.access?.cooldown;
		if (cooldown?.id === id) return cooldown.policy;
	}
	throw new Error(`no cooldown for ${id}; configure the policy`);
}

const POLICY = cooldownPolicy("react:user");

let db: DatabaseSync;
let now: number;

beforeEach(() => {
	db = new DatabaseSync(":memory:");
	initDb(db);
	now = 1_700_000_000_000;
});

afterEach(() => {
	db.close();
});

const makeGate = (channel = "chan") =>
	new SqliteCommandGate(db, channel, () => now);

describe("sqlite command gate", () => {
	it("blocks the same user and allows another", () => {
		const gate = makeGate();
		expect(gate.tryAcquire("react:user", POLICY, "u1", false).ok).toBe(true);

		const blocked = gate.tryAcquire("react:user", POLICY, "u1", false);
		expect(blocked).toEqual({ ok: false, remainingMs: POLICY.durationMs });
		expect(gate.tryAcquire("react:user", POLICY, "u2", false).ok).toBe(true);
	});

	it("keeps the cooldown across gate instances on the same database", () => {
		makeGate().tryAcquire("react:user", POLICY, "u1", false);

		expect(makeGate().tryAcquire("react:user", POLICY, "u1", false).ok).toBe(
			false,
		);
	});

	it("allows a command after the cooldown expires", () => {
		const gate = makeGate();
		gate.tryAcquire("react:user", POLICY, "u1", false);
		now += POLICY.durationMs;

		expect(gate.tryAcquire("react:user", POLICY, "u1", false).ok).toBe(true);
	});

	it("gives moderators a free pass only for exempt policies", () => {
		const gate = makeGate();
		gate.tryAcquire("react:user", POLICY, "u1", true);

		expect(gate.tryAcquire("react:user", POLICY, "u1", true).ok).toBe(false);
		expect(
			gate.tryAcquire("me:user", cooldownPolicy("me:user"), "u2", true).ok,
		).toBe(true);
	});

	it("isolates cooldowns by channel and cooldown id", () => {
		const gate = makeGate("c1");
		gate.tryAcquire("react:user", POLICY, "u1", false);

		expect(
			makeGate("c2").tryAcquire("react:user", POLICY, "u1", false).ok,
		).toBe(true);
		expect(
			gate.tryAcquire("me:user", cooldownPolicy("me:user"), "u1", false).ok,
		).toBe(true);
	});
});
