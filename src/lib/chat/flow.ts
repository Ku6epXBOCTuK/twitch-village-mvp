import type { ChatEventSource, ChatPort } from "#lib/domain/chat-command.js";
import { SseChatEventSource } from "./sse-events.js";

export function startChatFlow(
	getCommands: () => ChatPort | null,
	events: ChatEventSource = new SseChatEventSource(),
): () => void {
	return events.subscribe((event) => {
		const commands = getCommands();
		if (!commands) return;

		commands.observe(event.message);
		if (event.type === "viewer-command") {
			commands.execute(event.command, event.message);
		}
	});
}
