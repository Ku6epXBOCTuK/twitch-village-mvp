import { describe, expect, it, vi } from "vitest";
import type { ViewerCommands } from "./commands.js";
import { COOLDOWNS, DONOR_LOGINS } from "./config.js";
import { createCommandGate } from "./cooldowns.js";
import { handleChatMessage } from "./flow.js";
import type { ChatMessage } from "./port.js";

function makeCommands(overrides: Partial<ViewerCommands> = {}): ViewerCommands {
	return {
		joinViewer: vi.fn(),
		removeBots: vi.fn(),
		chop: vi.fn(),
		plant: vi.fn(),
		mine: vi.fn(),
		fish: vi.fn(),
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
		const chop = vi.fn();
		const plant = vi.fn();
		const mine = vi.fn();
		const fish = vi.fn();
		const commands = makeCommands({ chop, plant, mine, fish });

		handleChatMessage(commands, message("привет"), freshGate());

		expect(chop).not.toHaveBeenCalled();
		expect(plant).not.toHaveBeenCalled();
		expect(mine).not.toHaveBeenCalled();
		expect(fish).not.toHaveBeenCalled();
	});

	it("routes planting and mining to the sender", () => {
		const plant = vi.fn();
		const mine = vi.fn();
		const commands = makeCommands({ plant, mine });

		handleChatMessage(commands, message("!сажать"), freshGate());
		handleChatMessage(commands, message("!шахта"), freshGate());

		expect(plant).toHaveBeenCalledWith("u1");
		expect(mine).toHaveBeenCalledWith("u1");
	});

	it("routes fishing to the sender", () => {
		const fish = vi.fn();
		const commands = makeCommands({ fish });

		handleChatMessage(commands, message("!fish"), freshGate());
		handleChatMessage(commands, message("!рыбалка"), freshGate());

		expect(fish).toHaveBeenCalledTimes(2);
		expect(fish).toHaveBeenCalledWith("u1");
	});

	it("routes English names and ignores letter case", () => {
		const chop = vi.fn();
		const plant = vi.fn();
		const commands = makeCommands({ chop, plant });

		handleChatMessage(commands, message("!CHOP"), freshGate());
		handleChatMessage(commands, message("!plant"), freshGate());

		expect(chop).toHaveBeenCalledWith("u1");
		expect(plant).toHaveBeenCalledWith("u1");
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
