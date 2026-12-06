import { describe, expect, it, vi } from "vitest";
import type {
	ChatEvent,
	ChatEventHandler,
	ChatEventSource,
	ViewerCommands,
} from "#lib/domain/chat-command.js";
import { startChatFlow } from "./flow.js";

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

function fakeSource() {
	const handlers = new Set<ChatEventHandler>();
	const source: ChatEventSource = {
		subscribe(handler) {
			handlers.add(handler);
			return () => {
				handlers.delete(handler);
			};
		},
	};
	return {
		source,
		emit(event: ChatEvent) {
			for (const handler of [...handlers]) handler(event);
		},
	};
}

const message = {
	channel: "chan",
	userId: "u1",
	user: "alice",
	login: "alice",
	text: "!me",
	isMod: false,
};

describe("chat flow", () => {
	it("registers the sender of every message", () => {
		const commands = makeCommands();
		const { source, emit } = fakeSource();
		startChatFlow(() => commands, source);

		emit({ type: "message", message: { ...message, text: "привет" } });

		expect(commands.joinViewer).toHaveBeenCalledWith({
			userId: "u1",
			user: "alice",
			login: "alice",
		});
	});

	it("runs an authorized command through the shared catalog", () => {
		const commands = makeCommands();
		const { source, emit } = fakeSource();
		startChatFlow(() => commands, source);

		emit({
			type: "command",
			commandName: "!me",
			message,
			argument: "",
		});

		expect(commands.focusViewer).toHaveBeenCalledWith("u1");
	});

	it("ignores unknown command names", () => {
		const commands = makeCommands();
		const { source, emit } = fakeSource();
		startChatFlow(() => commands, source);

		emit({
			type: "command",
			commandName: "!unknown",
			message,
			argument: "",
		});

		expect(commands.focusViewer).not.toHaveBeenCalled();
	});

	it("stops applying events after disposal", () => {
		const commands = makeCommands();
		const { source, emit } = fakeSource();
		const stop = startChatFlow(() => commands, source);

		stop();
		emit({ type: "message", message });

		expect(commands.joinViewer).not.toHaveBeenCalled();
	});
});
