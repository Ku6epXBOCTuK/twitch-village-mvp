import { describe, expect, it, vi } from "vitest";
import type { ChatEvent } from "#lib/domain/chat-command.js";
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

describe("chat command dispatch", () => {
	it("adds and removes donors through the registry", () => {
		const donors = registry();
		const publish = vi.fn();

		dispatchChatCommand("donor-add", message, " BOB ", {
			donors,
			publish,
		});
		expect(donors.has("bob")).toBe(true);
		expect(donors.add).toHaveBeenCalledWith("bob");

		dispatchChatCommand("donor-remove", message, "BOB", {
			donors,
			publish,
		});
		expect(donors.has("bob")).toBe(false);
		expect(donors.remove).toHaveBeenCalledWith("bob");
		expect(publish).not.toHaveBeenCalled();
	});

	it("publishes an authorized viewer command as a typed event", () => {
		const published: ChatEvent[] = [];
		dispatchChatCommand("me", message, "", {
			donors: registry(),
			publish: (event) => published.push(event),
		});
		expect(published).toEqual([
			{ type: "viewer-command", command: { kind: "me" }, message },
		]);
	});

	it("publishes a world command without applying server effects", () => {
		const donors = registry();
		const publish = vi.fn();

		dispatchChatCommand("winter", message, "", { donors, publish });

		expect(donors.add).not.toHaveBeenCalled();
		expect(publish).toHaveBeenCalledWith({
			type: "viewer-command",
			command: { kind: "season", season: "winter" },
			message,
		});
	});
});
