import {
	applyViewerCommand,
	type ChatEventSource,
	type ViewerCommands,
} from "#lib/domain/chat-command.js";
import { toViewerIdentity } from "#lib/domain/viewer.js";
import { SseChatEventSource } from "./sse-events.js";

export function startChatFlow(
	getCommands: () => ViewerCommands | null,
	events: ChatEventSource = new SseChatEventSource(),
): () => void {
	return events.subscribe((event) => {
		const commands = getCommands();
		if (!commands) return;

		commands.joinViewer(toViewerIdentity(event.message));
		if (event.type === "viewer-command") {
			applyViewerCommand(commands, event.message, event.command);
		}
	});
}
