import { describe, expect, it, vi } from "vitest";
import { JOB_COMMANDS } from "#lib/domain/job-commands.js";
import type { ViewerCommands } from "./commands.js";
import { COOLDOWNS, DONOR_LOGINS } from "./config.js";
import { createCommandGate } from "./cooldowns.js";
import { handleChatMessage } from "./flow.js";
import type { ChatMessage } from "./port.js";

function makeCommands(overrides: Partial<ViewerCommands> = {}): ViewerCommands {
	return {
		joinViewer: vi.fn(),
		removeBots: vi.fn(),
		assignJob: vi.fn(),
		react: vi.fn(),
		focusViewer: vi.fn(),
		...overrides,
	};
}

const freshGate = () => createCommandGate(() => 0);

function message(
	text: string,
	overrides: Partial<ChatMessage> = {},
): ChatMessage {
	return {
		channel: "channel",
		userId: "u1",
		user: "alice",
		login: "alice",
		text,
		isMod: false,
		...overrides,
	};
}

function withDonor(login: string, run: () => void) {
	DONOR_LOGINS.add(login);
	try {
		run();
	} finally {
		DONOR_LOGINS.delete(login);
	}
}

describe("chat flow", () => {
	it("ignores unrelated messages", () => {
		const assignJob = vi.fn();
		const commands = makeCommands({ assignJob });

		handleChatMessage(commands, message("привет"), freshGate());

		expect(assignJob).not.toHaveBeenCalled();
	});

	it("routes job commands from catalog to the sender", () => {
		const assignJob = vi.fn();
		const commands = makeCommands({ assignJob });

		handleChatMessage(commands, message("!сажать"), freshGate());
		handleChatMessage(commands, message("!шахта"), freshGate());
		handleChatMessage(commands, message("!fish"), freshGate());
		handleChatMessage(commands, message("!рыбалка"), freshGate());

		expect(assignJob).toHaveBeenNthCalledWith(1, "u1", "plant");
		expect(assignJob).toHaveBeenNthCalledWith(2, "u1", "mine");
		expect(assignJob).toHaveBeenNthCalledWith(3, "u1", "fish");
		expect(assignJob).toHaveBeenNthCalledWith(4, "u1", "fish");
	});

	it("routes English job names and ignores letter case", () => {
		const assignJob = vi.fn();
		const commands = makeCommands({ assignJob });

		handleChatMessage(commands, message("!CHOP"), freshGate());
		handleChatMessage(commands, message("!plant"), freshGate());

		expect(assignJob).toHaveBeenNthCalledWith(1, "u1", "chop");
		expect(assignJob).toHaveBeenNthCalledWith(2, "u1", "plant");
	});

	it("routes every catalog job command and alias to assignJob", () => {
		for (const job of JOB_COMMANDS) {
			const assignJob = vi.fn();
			const commands = makeCommands({ assignJob });
			const names = [job.name, ...job.aliases];

			for (const name of names) {
				handleChatMessage(commands, message(name), freshGate());
			}

			expect(assignJob).toHaveBeenCalledTimes(names.length);
			for (const call of assignJob.mock.calls) {
				expect(call).toEqual(["u1", job.kind]);
			}
		}
	});

	it("routes !me to focusing the sender", () => {
		const commands = makeCommands();

		handleChatMessage(commands, message("!ME", { isMod: true }), freshGate());

		expect(commands.focusViewer).toHaveBeenCalledWith("u1");
	});

	it("allows only donors and moderators to use !me", () => {
		const commands = makeCommands();

		withDonor("donor", () => {
			handleChatMessage(commands, message("!me"), freshGate());
			expect(commands.focusViewer).not.toHaveBeenCalled();

			handleChatMessage(
				commands,
				message("!я", { login: "DONOR" }),
				freshGate(),
			);
			expect(commands.focusViewer).toHaveBeenCalledWith("u1");
		});
	});

	it("routes !react to the sender and applies its cooldown", () => {
		const gate = createCommandGate(() => 0);
		const commands = makeCommands();

		handleChatMessage(commands, message("!react"), gate);
		handleChatMessage(commands, message("!реакция"), gate);

		expect(commands.react).toHaveBeenCalledTimes(1);
		expect(commands.react).toHaveBeenCalledWith("u1");
	});

	it("blocks repeated !me from the same viewer until the cooldown expires", () => {
		let now = 0;
		const gate = createCommandGate(() => now);
		const commands = makeCommands();

		withDonor("donor", () => {
			const fromDonor = () => message("!me", { login: "donor" });
			handleChatMessage(commands, fromDonor(), gate);
			now = COOLDOWNS["me:user"].durationMs - 1;
			handleChatMessage(commands, fromDonor(), gate);
			now = COOLDOWNS["me:user"].durationMs;
			handleChatMessage(commands, fromDonor(), gate);
		});

		expect(commands.focusViewer).toHaveBeenCalledTimes(2);
	});

	it("shares the !me cooldown with its alias and not other viewers", () => {
		const gate = freshGate();
		const commands = makeCommands();

		withDonor("donor", () => {
			handleChatMessage(commands, message("!me", { login: "donor" }), gate);
			handleChatMessage(commands, message("!я", { login: "donor" }), gate);
			handleChatMessage(
				commands,
				message("!me", { login: "donor", userId: "u2" }),
				gate,
			);
		});

		expect(commands.focusViewer).toHaveBeenCalledTimes(2);
	});

	it("lets moderators bypass the !me cooldown", () => {
		const gate = freshGate();
		const commands = makeCommands();

		handleChatMessage(commands, message("!me", { isMod: true }), gate);
		handleChatMessage(commands, message("!я", { isMod: true }), gate);

		expect(commands.focusViewer).toHaveBeenCalledTimes(2);
	});

	it("does not charge a cooldown for a rejected !me", () => {
		const gate = freshGate();
		const commands = makeCommands();

		withDonor("donor", () => {
			handleChatMessage(commands, message("!me"), gate);
			handleChatMessage(commands, message("!me", { login: "donor" }), gate);
		});

		expect(commands.focusViewer).toHaveBeenCalledTimes(1);
	});
});
