import { describe, expect, it } from "vitest";
import { matchChatCommand } from "#lib/domain/chat-command.js";
import { WORK_ACTIONS, WORK_KINDS, WORKS } from "#lib/domain/work.js";

describe("work catalog", () => {
	it("declares a chat command for every work", () => {
		for (const kind of WORK_KINDS) {
			expect(matchChatCommand(WORKS[kind].name)?.command.id).toBe(kind);
		}
	});

	it("indexes every phase by its action", () => {
		for (const kind of WORK_KINDS) {
			const phases = WORKS[kind].phases;
			expect(phases.length).toBeGreaterThan(0);
			for (const phase of phases) {
				expect(WORK_ACTIONS[phase.action]).toBe(phase);
			}
		}
	});
});
