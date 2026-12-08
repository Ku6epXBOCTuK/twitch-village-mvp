import {
	type ChatCommandId,
	type ChatEvent,
	resolveCommand,
} from "#lib/domain/chat-command.js";
import type { DonorRegistry } from "#lib/domain/donors.js";
import type { ChatMessage } from "#lib/domain/viewer.js";

export interface ChatCommandDispatchDeps {
	readonly donors: DonorRegistry;
	readonly publish: (event: ChatEvent) => void;
}

export function dispatchChatCommand(
	id: ChatCommandId,
	message: ChatMessage,
	argument: string,
	{ donors, publish }: ChatCommandDispatchDeps,
): void {
	const effect = resolveCommand(id, argument);
	if (effect === null) return;

	switch (effect.kind) {
		case "donor-add":
			donors.add(effect.login);
			return;
		case "donor-remove":
			donors.remove(effect.login);
			return;
		default:
			publish({ type: "viewer-command", command: effect, message });
	}
}
