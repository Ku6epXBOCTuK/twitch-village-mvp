import { describe, expect, it, vi } from "vitest";
import type { ChatEvent, ChatEventHandler } from "#lib/domain/chat-command.js";
import type { CommandGate } from "#lib/domain/chat-policy.js";
import type { ChatMessage } from "#lib/domain/viewer.js";
import { createChatGateway } from "./gateway.js";
import type { ChatMessageHandler, ChatPort } from "./port.js";

function fakeAdapter() {
	let handler: ChatMessageHandler = () => {};
	const connect = vi.fn();
	const disconnect = vi.fn();
	const adapter: ChatPort = {
		onMessage: vi.fn((next) => {
			handler = next;
		}),
		connect,
		disconnect,
	};
	return {
		adapter,
		connect,
		disconnect,
		receive: (message: ChatMessage) => handler(message),
	};
}

const gate: CommandGate = {
	tryAcquire: () => ({ ok: true, remainingMs: 0 }),
};

const message = (text: string, isMod = false): ChatMessage => ({
	channel: "chan",
	userId: "u1",
	user: "alice",
	login: "alice",
	text,
	isMod,
});

function collect(gateway: ReturnType<typeof createChatGateway>) {
	const events: ChatEvent[] = [];
	const handler: ChatEventHandler = (event) => events.push(event);
	gateway.subscribe(handler);
	return events;
}

describe("chat gateway", () => {
	it("publishes every message and an allowed command", () => {
		const { adapter, receive } = fakeAdapter();
		const gateway = createChatGateway({
			channel: "chan",
			donors: new Set(),
			gate,
			adapter,
		});
		const events = collect(gateway);

		receive(message("!react"));

		expect(events).toEqual([
			{ type: "message", message: message("!react") },
			{
				type: "command",
				commandName: "!react",
				message: message("!react"),
				argument: "",
			},
		]);
	});

	it("does not publish a denied command", () => {
		const { adapter, receive } = fakeAdapter();
		const gateway = createChatGateway({
			channel: "chan",
			donors: new Set(),
			gate,
			adapter,
		});
		const events = collect(gateway);

		receive(message("!bots"));

		expect(events).toEqual([{ type: "message", message: message("!bots") }]);
	});

	it("connects once and stops publishing after disposal", () => {
		const { adapter, connect, disconnect, receive } = fakeAdapter();
		const gateway = createChatGateway({
			channel: "chan",
			donors: new Set(),
			gate,
			adapter,
		});
		const events = collect(gateway);

		gateway.connect();
		gateway.connect();
		gateway[Symbol.dispose]();
		receive(message("привет"));

		expect(connect).toHaveBeenCalledTimes(1);
		expect(disconnect).toHaveBeenCalledTimes(1);
		expect(events).toEqual([]);
	});
});
