import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import type { ChatEvent, ChatEventHandler } from "#lib/domain/chat-command.js";
import type { CommandGate } from "#lib/domain/chat-policy.js";
import type { DonorRegistry } from "#lib/domain/donors.js";
import type { ChatMessage } from "#lib/domain/viewer.js";
import { initDb } from "../db-test-utils.js";
import { SqliteDonorsRepo } from "../donors/sqlite-adapter.js";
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

function fakeDonors(): DonorRegistry {
	const logins = new Set<string>();
	return {
		has: (login) => logins.has(login),
		add: vi.fn((login) => void logins.add(login)),
		remove: vi.fn((login) => void logins.delete(login)),
	};
}

const gate: CommandGate = {
	tryAcquire: () => ({ ok: true, remainingMs: 0 }),
};

const message = (
	text: string,
	isMod = false,
	login = "alice",
): ChatMessage => ({
	channel: "chan",
	userId: "u1",
	user: login,
	login,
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
	it("publishes every message and an allowed viewer command", () => {
		const { adapter, receive } = fakeAdapter();
		const gateway = createChatGateway({
			channel: "chan",
			donors: fakeDonors(),
			gate,
			adapter,
		});
		const events = collect(gateway);

		receive(message("!react"));

		expect(events).toEqual([
			{ type: "message", message: message("!react") },
			{
				type: "viewer-command",
				command: { kind: "react" },
				message: message("!react"),
			},
		]);
	});

	it("does not publish a denied command", () => {
		const { adapter, receive } = fakeAdapter();
		const gateway = createChatGateway({
			channel: "chan",
			donors: fakeDonors(),
			gate,
			adapter,
		});
		const events = collect(gateway);

		receive(message("!bots"));

		expect(events).toEqual([{ type: "message", message: message("!bots") }]);
	});

	it("lets a moderator change donors without publishing a client event", () => {
		const { adapter, receive } = fakeAdapter();
		const donors = fakeDonors();
		const gateway = createChatGateway({
			channel: "chan",
			donors,
			gate,
			adapter,
		});
		const events = collect(gateway);

		receive(message("!donor add Bob", true));

		expect(donors.has("bob")).toBe(true);
		expect(events).toEqual([
			{ type: "message", message: message("!donor add Bob", true) },
		]);
	});

	it("publishes only the message when a regular viewer manages donors", () => {
		const { adapter, receive } = fakeAdapter();
		const gateway = createChatGateway({
			channel: "chan",
			donors: fakeDonors(),
			gate,
			adapter,
		});
		const events = collect(gateway);

		receive(message("!donor add Bob"));

		expect(events).toEqual([
			{ type: "message", message: message("!donor add Bob") },
		]);
	});

	it("changes !me access immediately with the SQLite donor list", () => {
		const db = new DatabaseSync(":memory:");
		initDb(db);
		try {
			const donors = new SqliteDonorsRepo(db, "chan");
			const { adapter, receive } = fakeAdapter();
			const gateway = createChatGateway({
				channel: "chan",
				donors,
				gate,
				adapter,
			});
			const events = collect(gateway);

			receive(message("!donor add Bob", true));
			receive(message("!me", false, "bob"));
			expect(events.at(-1)).toEqual({
				type: "viewer-command",
				command: { kind: "me" },
				message: message("!me", false, "bob"),
			});

			receive(message("!donor remove Bob", true));
			receive(message("!me", false, "bob"));
			expect(events.at(-1)).toEqual({
				type: "message",
				message: message("!me", false, "bob"),
			});
		} finally {
			db.close();
		}
	});

	it("connects once and stops publishing after disposal", () => {
		const { adapter, connect, disconnect, receive } = fakeAdapter();
		const gateway = createChatGateway({
			channel: "chan",
			donors: fakeDonors(),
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
