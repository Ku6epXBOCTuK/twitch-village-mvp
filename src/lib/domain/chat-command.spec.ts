import { describe, expect, it, vi } from "vitest";
import type { ViewerCommands } from "./chat-command.js";
import {
	applyViewerCommand,
	BOT_LIMIT,
	CHAT_COMMAND_IDS,
	COMMANDS,
	matchChatCommand,
	resolveCommand,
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
	it("matches every declared name to its own command", () => {
		for (const id of CHAT_COMMAND_IDS) {
			for (const name of COMMANDS[id].names) {
				expect(matchChatCommand(name)?.id, name).toBe(id);
			}
		}
	});

	it("matches English and Russian job names and aliases", () => {
		for (const text of ["!CHOP", "!рубить", "!fish", "!рыбалка"]) {
			const matched = matchChatCommand(text);
			expect(matched?.id).toBe(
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
		expect(matched?.id).toBe("donor-add");
		expect(matched?.argument).toBe("Alice");
		expect(matchChatCommand("!донор удалить BOB")?.id).toBe("donor-remove");
	});

	it("declares access and cooldown policies", () => {
		expect(COMMANDS.bots.access?.modOnly).toBe(true);
		expect(COMMANDS.me.access).toMatchObject({
			donorOnly: true,
			cooldown: {
				id: "me:user",
				policy: { scope: "user", exemptMods: true },
			},
		});
		expect(COMMANDS.react.access?.cooldown?.id).toBe("react:user");
		expect(COMMANDS["donor-add"].access).toEqual({ modOnly: true });
		expect(COMMANDS["donor-remove"].access).toEqual({ modOnly: true });
	});

	it("resolves viewer commands into typed events", () => {
		expect(resolveCommand("bots", "3")).toEqual({ kind: "bots", count: 3 });
		expect(resolveCommand("bots", "")).toEqual({ kind: "bots", count: 5 });
		expect(resolveCommand("bots", String(BOT_LIMIT + 10))).toEqual({
			kind: "bots",
			count: BOT_LIMIT,
		});
		expect(resolveCommand("me", "")).toEqual({ kind: "me" });
		expect(resolveCommand("donor-add", "alice")).toEqual({
			kind: "donor-add",
			login: "alice",
		});
		expect(resolveCommand("donor-add", "two words")).toBeNull();
	});

	it("resolves every job command into a typed job event", () => {
		for (const kind of WORK_KINDS) {
			const name = WORKS[kind].names[0];
			const matched = matchChatCommand(name);
			if (!matched) throw new Error(`No match for ${name}`);
			expect(matched.id).toBe(kind);
			expect(resolveCommand(kind, "")).toEqual({
				kind: "job",
				work: kind,
			});
		}
	});

	it("applies viewer commands through the viewer port", () => {
		const target = commands();
		applyViewerCommand(target, message("!bots"), { kind: "bots", count: 2 });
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
