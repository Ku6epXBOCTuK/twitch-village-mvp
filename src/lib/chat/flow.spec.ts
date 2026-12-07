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

	it("applies an authorized viewer event without parsing the command", () => {
		const commands = makeCommands();
		const { source, emit } = fakeSource();
		startChatFlow(() => commands, source);

		emit({ type: "viewer-command", command: { kind: "me" }, message });

		expect(commands.focusViewer).toHaveBeenCalledWith("u1");
	});

	it("applies a job event", () => {
		const commands = makeCommands();
		const { source, emit } = fakeSource();
		startChatFlow(() => commands, source);

		emit({
			type: "viewer-command",
			command: { kind: "job", work: "chop" },
			message,
		});

		expect(commands.assignJob).toHaveBeenCalledWith("u1", "chop");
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
