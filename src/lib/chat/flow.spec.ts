import { describe, expect, it, vi } from "vitest";
import type {
	ChatEvent,
	ChatEventHandler,
	ChatEventSource,
	ChatPort,
} from "#lib/domain/chat-command.js";
import { startChatFlow } from "./flow.js";

function makeChatPort(overrides: Partial<ChatPort> = {}): ChatPort {
	return {
		observe: vi.fn(),
		execute: vi.fn(),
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
		const chat = makeChatPort();
		const { source, emit } = fakeSource();
		startChatFlow(() => chat, source);

		emit({ type: "message", message: { ...message, text: "привет" } });

		expect(chat.observe).toHaveBeenCalledWith({
			userId: "u1",
			user: "alice",
			login: "alice",
			channel: "chan",
			text: "привет",
			isMod: false,
		});
		expect(chat.execute).not.toHaveBeenCalled();
	});

	it("executes an authorized viewer event without parsing the command", () => {
		const chat = makeChatPort();
		const { source, emit } = fakeSource();
		startChatFlow(() => chat, source);

		emit({ type: "viewer-command", command: { kind: "me" }, message });

		expect(chat.observe).toHaveBeenCalledWith(message);
		expect(chat.execute).toHaveBeenCalledWith({ kind: "me" }, message);
	});

	it("executes a job event", () => {
		const chat = makeChatPort();
		const { source, emit } = fakeSource();
		startChatFlow(() => chat, source);

		emit({
			type: "viewer-command",
			command: { kind: "job", work: "chop" },
			message,
		});

		expect(chat.execute).toHaveBeenCalledWith(
			{ kind: "job", work: "chop" },
			message,
		);
	});

	it("executes a cancel-job event", () => {
		const chat = makeChatPort();
		const { source, emit } = fakeSource();
		startChatFlow(() => chat, source);

		emit({
			type: "viewer-command",
			command: { kind: "cancel-job" },
			message,
		});

		expect(chat.execute).toHaveBeenCalledWith({ kind: "cancel-job" }, message);
	});

	it("stops applying events after disposal", () => {
		const chat = makeChatPort();
		const { source, emit } = fakeSource();
		const stop = startChatFlow(() => chat, source);

		stop();
		emit({ type: "message", message });

		expect(chat.observe).not.toHaveBeenCalled();
		expect(chat.execute).not.toHaveBeenCalled();
	});
});
