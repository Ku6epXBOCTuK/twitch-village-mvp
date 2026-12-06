import { describe, expect, it } from "vitest";
import type { ChatEvent, ChatEventHandler } from "#lib/domain/chat-command.js";
import { GET } from "./+server.js";

function fakeSource() {
	const handlers = new Set<ChatEventHandler>();
	return {
		subscribe(handler: ChatEventHandler) {
			handlers.add(handler);
			return () => {
				handlers.delete(handler);
			};
		},
		emit(event: ChatEvent) {
			for (const handler of [...handlers]) handler(event);
		},
		size: () => handlers.size,
	};
}

const event: ChatEvent = {
	type: "command",
	commandName: "!react",
	message: {
		channel: "chan",
		userId: "u1",
		user: "alice",
		login: "alice",
		text: "!react",
		isMod: false,
	},
	argument: "",
};

describe("chat event stream", () => {
	it("streams authorized events as SSE data", async () => {
		const source = fakeSource();
		const controller = new AbortController();
		const request = new Request("http://localhost/api/chat/events", {
			signal: controller.signal,
		});
		const response = await GET({
			locals: { chatEvents: source },
			request,
		} as unknown as Parameters<typeof GET>[0]);

		const pending = response.body?.getReader().read();
		source.emit(event);
		const chunk = await pending;

		expect(response.headers.get("content-type")).toBe("text/event-stream");
		expect(new TextDecoder().decode(chunk?.value)).toBe(
			`data: ${JSON.stringify(event)}\n\n`,
		);
	});

	it("unsubscribes when the request is aborted", async () => {
		const source = fakeSource();
		const controller = new AbortController();
		const request = new Request("http://localhost/api/chat/events", {
			signal: controller.signal,
		});
		await GET({
			locals: { chatEvents: source },
			request,
		} as unknown as Parameters<typeof GET>[0]);
		expect(source.size()).toBe(1);

		controller.abort();

		expect(source.size()).toBe(0);
	});
});
