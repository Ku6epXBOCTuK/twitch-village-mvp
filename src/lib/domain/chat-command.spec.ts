import { describe, expect, it, vi } from "vitest";
import type { ViewerCommands } from "./chat-command.js";
import { BOT_LIMIT, CHAT_COMMANDS, matchChatCommand } from "./chat-command.js";
import type { ChatMessage } from "./viewer.js";

function commands(): ViewerCommands {
	return {
		joinViewer: vi.fn(),
		removeBots: vi.fn(),
		assignJob: vi.fn(),
		react: vi.fn(),
		focusViewer: vi.fn(),
	};
}

function message(text: string): ChatMessage {
	return {
		channel: "chan",
		userId: "u1",
		user: "alice",
		login: "alice",
		text,
		isMod: false,
	};
}

describe("chat command catalog", () => {
	it("matches English and Russian job names and aliases", () => {
		for (const text of ["!CHOP", "!рубить", "!fish", "!рыбалка"]) {
			const matched = matchChatCommand(text);
			expect(matched?.command.name).toBe(
				text === "!рыбалка" || text === "!fish" ? "!fish" : "!chop",
			);
		}
	});

	it("passes the argument to the command", () => {
		const matched = matchChatCommand("!bots 3");
		expect(matched?.argument).toBe("3");
	});

	it("caps the bot count", () => {
		const target = commands();
		const bots = matchChatCommand("!bots")?.command;
		bots?.run(target, message("!bots"), String(BOT_LIMIT + 10));
		expect(target.joinViewer).toHaveBeenCalledTimes(BOT_LIMIT);
	});

	it("declares access and cooldown policies", () => {
		const find = (name: string) => CHAT_COMMANDS.find((c) => c.name === name);
		expect(find("!bots")?.access?.modOnly).toBe(true);
		expect(find("!me")?.access).toEqual({
			donorOnly: true,
			cooldownId: "me:user",
		});
		expect(find("!react")?.access?.cooldownId).toBe("react:user");
	});
});
