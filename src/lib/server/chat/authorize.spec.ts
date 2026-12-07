import { describe, expect, it, vi } from "vitest";
import type { CommandGate } from "#lib/domain/chat-policy.js";
import type { ChatMessage } from "#lib/domain/viewer.js";
import { authorize } from "./authorize.js";

const message = (
	text: string,
	overrides: Partial<ChatMessage> = {},
): ChatMessage => ({
	channel: "chan",
	userId: "u1",
	user: "alice",
	login: "alice",
	text,
	isMod: false,
	...overrides,
});

function gate(accepted = true): CommandGate {
	return {
		tryAcquire: vi.fn(() => ({ ok: accepted, remainingMs: 0 })),
	};
}

describe("chat authorization", () => {
	it("ignores messages without a command", () => {
		const noGate = gate();
		const decision = authorize(message("привет"), {
			donors: new Set(),
			gate: noGate,
		});
		expect(decision).toEqual({ kind: "no-command" });
		expect(noGate.tryAcquire).not.toHaveBeenCalled();
	});

	it("rejects a moderator command for a regular viewer", () => {
		const decision = authorize(message("!bots"), {
			donors: new Set(["alice"]),
			gate: gate(),
		});
		expect(decision).toEqual({ kind: "denied", reason: "mod-only" });
	});

	it("allows a moderator command for a moderator", () => {
		const decision = authorize(message("!bots", { isMod: true }), {
			donors: new Set(),
			gate: gate(),
		});
		expect(decision.kind).toBe("allowed");
	});

	it("allows donor commands for donors and moderators only", () => {
		const deps = { donors: new Set(["alice"]), gate: gate() };
		expect(authorize(message("!me", { login: "ALICE" }), deps).kind).toBe(
			"allowed",
		);
		expect(authorize(message("!me", { login: "stranger" }), deps)).toEqual({
			kind: "denied",
			reason: "donor-only",
		});
		expect(
			authorize(message("!me", { login: "stranger", isMod: true }), deps).kind,
		).toBe("allowed");
	});

	it("rejects donor management for a regular viewer", () => {
		expect(
			authorize(message("!donor add bob"), {
				donors: new Set(["alice"]),
				gate: gate(),
			}),
		).toEqual({ kind: "denied", reason: "mod-only" });
		expect(
			authorize(message("!donor add bob", { isMod: true }), {
				donors: new Set(["alice"]),
				gate: gate(),
			}).kind,
		).toBe("allowed");
	});

	it("reads the current donor list on every check", () => {
		const donors = new Set(["alice"]);
		const deps = { donors, gate: gate() };
		expect(authorize(message("!me"), deps).kind).toBe("allowed");
		donors.delete("alice");
		expect(authorize(message("!me"), deps)).toEqual({
			kind: "denied",
			reason: "donor-only",
		});
	});

	it("denies a cooldown-limited command when the gate rejects it", () => {
		const decision = authorize(message("!react"), {
			donors: new Set(),
			gate: gate(false),
		});
		expect(decision).toEqual({ kind: "denied", reason: "cooldown" });
	});

	it("returns the command and argument for an allowed command", () => {
		const decision = authorize(message("!bots 3", { isMod: true }), {
			donors: new Set(),
			gate: gate(),
		});
		expect(decision).toMatchObject({
			kind: "allowed",
			argument: "3",
			command: { id: "bots" },
		});
	});
});
