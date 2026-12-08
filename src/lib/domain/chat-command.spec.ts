import * as v from "valibot";
import { describe, expect, it } from "vitest";
import {
	BOT_LIMIT,
	CHAT_COMMAND_IDS,
	COMMANDS,
	matchChatCommand,
	resolveCommand,
	viewerCommandSchema,
} from "./chat-command.js";
import { WORK_KINDS, WORKS } from "./work.js";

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
		expect(COMMANDS["cancel-job"].access).toBeUndefined();
	});

	it("marks donor commands as server-side and the rest as viewer-side", () => {
		expect(COMMANDS["donor-add"].target).toBe("server");
		expect(COMMANDS["donor-remove"].target).toBe("server");
		for (const id of CHAT_COMMAND_IDS) {
			if (id === "donor-add" || id === "donor-remove") continue;
			expect(COMMANDS[id].target, id).toBe("viewer");
		}
	});

	it("resolves viewer commands into typed events", () => {
		expect(resolveCommand("bots", "3")).toEqual({ kind: "bots", count: 3 });
		expect(resolveCommand("bots", "")).toEqual({ kind: "bots", count: 5 });
		expect(resolveCommand("bots", String(BOT_LIMIT + 10))).toEqual({
			kind: "bots",
			count: BOT_LIMIT,
		});
		expect(resolveCommand("me", "")).toEqual({ kind: "me" });
		expect(resolveCommand("cancel-job", "")).toEqual({ kind: "cancel-job" });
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

	it("validates viewer effects from the registry and rejects server effects", () => {
		const parse = (value: unknown) => v.safeParse(viewerCommandSchema, value);
		expect(parse({ kind: "cancel-job" }).success).toBe(true);
		expect(parse({ kind: "job", work: "chop" }).success).toBe(true);
		expect(parse({ kind: "donor-add", login: "alice" }).success).toBe(false);
	});

	it("matches the rest command from chat", () => {
		expect(matchChatCommand("!отдыхать")).toEqual({
			id: "cancel-job",
			argument: "",
		});
		expect(resolveCommand("cancel-job", "")).toEqual({ kind: "cancel-job" });
	});
});
