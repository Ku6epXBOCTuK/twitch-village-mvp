import { describe, expect, it, vi } from "vitest";
import type { ViewerCommands } from "./chat-command.js";
import {
	applyViewerCommand,
	BOT_LIMIT,
	CHAT_COMMANDS,
	matchChatCommand,
	resolveViewerCommand,
} from "./chat-command.js";
import type { ChatMessage } from "./viewer.js";
import { WORK_KINDS, WORKS } from "./work.js";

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
			expect(matched?.command.id).toBe(
				text === "!рыбалка" || text === "!fish" ? "fish" : "chop",
			);
		}
	});

	it("passes the argument to the command", () => {
		const matched = matchChatCommand("!bots 3");
		expect(matched?.argument).toBe("3");
	});

	it("matches donor management commands with a login argument", () => {
		const matched = matchChatCommand("!donor add Alice");
		expect(matched?.command.id).toBe("donor-add");
		expect(matched?.argument).toBe("Alice");
		expect(matchChatCommand("!донор удалить BOB")?.command.id).toBe(
			"donor-remove",
		);
	});

	it("declares access and cooldown policies", () => {
		const find = (id: string) => CHAT_COMMANDS.find((c) => c.id === id);
		expect(find("bots")?.access?.modOnly).toBe(true);
		expect(find("me")?.access).toEqual({
			donorOnly: true,
			cooldownId: "me:user",
		});
		expect(find("react")?.access?.cooldownId).toBe("react:user");
		expect(find("donor-add")?.access).toEqual({ modOnly: true });
		expect(find("donor-remove")?.access).toEqual({ modOnly: true });
	});

	it("resolves viewer commands into typed events", () => {
		expect(resolveViewerCommand(CHAT_COMMANDS[0], "3")).toEqual({
			kind: "bots",
			count: 3,
		});
		expect(resolveViewerCommand(CHAT_COMMANDS[0], "")).toEqual({
			kind: "bots",
			count: 5,
		});
		expect(
			resolveViewerCommand(CHAT_COMMANDS[0], String(BOT_LIMIT + 10)),
		).toEqual({
			kind: "bots",
			count: BOT_LIMIT,
		});
		const me = CHAT_COMMANDS.find((command) => command.id === "me");
		expect(me && resolveViewerCommand(me, "")).toEqual({ kind: "me" });
		const donor = CHAT_COMMANDS.find((c) => c.id === "donor-add");
		expect(donor && resolveViewerCommand(donor, "alice")).toBeNull();
	});

	it("resolves every job command into a typed job event", () => {
		for (const kind of WORK_KINDS) {
			const matched = matchChatCommand(WORKS[kind].name);
			if (!matched) throw new Error(`No match for ${WORKS[kind].name}`);
			expect(matched.command.id).toBe(kind);
			expect(resolveViewerCommand(matched.command, "")).toEqual({
				kind: "job",
				work: kind,
			});
		}
	});

	it("applies viewer commands through the viewer port", () => {
		const target = commands();
		const bots = resolveViewerCommand(CHAT_COMMANDS[0], "2");
		if (bots !== null) applyViewerCommand(target, message("!bots"), bots);
		expect(target.joinViewer).toHaveBeenCalledTimes(2);

		applyViewerCommand(target, message("!me"), { kind: "me" });
		expect(target.focusViewer).toHaveBeenCalledWith("u1");

		applyViewerCommand(target, message("!react"), { kind: "react" });
		expect(target.react).toHaveBeenCalledWith("u1");

		applyViewerCommand(target, message("!chop"), {
			kind: "job",
			work: "chop",
		});
		expect(target.assignJob).toHaveBeenCalledWith("u1", "chop");
	});
});
