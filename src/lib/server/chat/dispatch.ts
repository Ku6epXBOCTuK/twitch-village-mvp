import {
	type ChatCommandSpec,
	type ChatEvent,
	resolveViewerCommand,
} from "#lib/domain/chat-command.js";
import { type DonorRegistry, parseDonorLogin } from "#lib/domain/donors.js";
import type { ChatMessage } from "#lib/domain/viewer.js";

export interface ChatCommandDispatchDeps {
	readonly donors: DonorRegistry;
	readonly publish: (event: ChatEvent) => void;
}

export function dispatchChatCommand(
	command: ChatCommandSpec,
	message: ChatMessage,
	argument: string,
	{ donors, publish }: ChatCommandDispatchDeps,
): void {
	if (command.id === "donor-add" || command.id === "donor-remove") {
		const login = parseDonorLogin(argument);
		if (login === null) return;
		if (command.id === "donor-add") donors.add(login);
		else donors.remove(login);
		return;
	}

	const viewerCommand = resolveViewerCommand(command, argument);
	if (viewerCommand !== null) {
		publish({ type: "viewer-command", command: viewerCommand, message });
	}
}
