import { describe, expect, it, vi } from "vitest";
import { CHAT_COMMANDS, type ChatEvent } from "#lib/domain/chat-command.js";
import type { DonorRegistry } from "#lib/domain/donors.js";
import type { ChatMessage } from "#lib/domain/viewer.js";
import { dispatchChatCommand } from "./dispatch.js";

function registry(): DonorRegistry {
	const logins = new Set<string>();
	return {
		has: (login) => logins.has(login),
		add: vi.fn((login) => void logins.add(login)),
		remove: vi.fn((login) => void logins.delete(login)),
	};
}

const message: ChatMessage = {
	channel: "chan",
	userId: "u1",
	user: "alice",
	login: "alice",
	text: "!donor add bob",
	isMod: true,
};

function command(id: string) {
	const spec = CHAT_COMMANDS.find((candidate) => candidate.id === id);
	if (spec === undefined) throw new Error(`missing command ${id}`);
	return spec;
}

describe("chat command dispatch", () => {
	it("adds and removes donors through the registry", () => {
		const donors = registry();
		const publish = vi.fn();

		dispatchChatCommand(command("donor-add"), message, " BOB ", {
			donors,
			publish,
		});
		expect(donors.has("bob")).toBe(true);
		expect(donors.add).toHaveBeenCalledWith("bob");

		dispatchChatCommand(command("donor-remove"), message, "BOB", {
			donors,
			publish,
		});
		expect(donors.has("bob")).toBe(false);
		expect(donors.remove).toHaveBeenCalledWith("bob");
		expect(publish).not.toHaveBeenCalled();
	});

	it("ignores an invalid donor login", () => {
		const donors = registry();
		dispatchChatCommand(command("donor-add"), message, "two words", {
			donors,
			publish: vi.fn(),
		});
		expect(donors.add).not.toHaveBeenCalled();
	});

	it("publishes an authorized viewer command as a typed event", () => {
		const published: ChatEvent[] = [];
		dispatchChatCommand(command("me"), message, "", {
			donors: registry(),
			publish: (event) => published.push(event),
		});
		expect(published).toEqual([
			{ type: "viewer-command", command: { kind: "me" }, message },
		]);
	});
});
