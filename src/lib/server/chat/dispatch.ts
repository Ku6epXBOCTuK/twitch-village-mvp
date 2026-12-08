import {
	CHAT_COMMAND_IDS,
	type ChatCommandEffect,
	type ChatCommandId,
	type ChatEvent,
	COMMANDS,
	resolveCommand,
	type ServerEffect,
} from "#lib/domain/chat-command.js";
import type { DonorRegistry } from "#lib/domain/donors.js";
import type { ChatMessage } from "#lib/domain/viewer.js";

export interface ChatCommandDispatchDeps {
	readonly donors: DonorRegistry;
	readonly publish: (event: ChatEvent) => void;
}

const serverEffectKinds = new Set(
	CHAT_COMMAND_IDS.filter((id) => COMMANDS[id].target === "server").map(
		(id) => COMMANDS[id].effectKind,
	),
);

function isServerEffect(effect: ChatCommandEffect): effect is ServerEffect {
	return serverEffectKinds.has(effect.kind);
}

export function dispatchChatCommand(
	id: ChatCommandId,
	message: ChatMessage,
	argument: string,
	{ donors, publish }: ChatCommandDispatchDeps,
): void {
	const effect = resolveCommand(id, argument);
	if (effect === null) return;

	if (isServerEffect(effect)) {
		switch (effect.kind) {
			case "donor-add":
				donors.add(effect.login);
				return;
			case "donor-remove":
				donors.remove(effect.login);
				return;
			default: {
				const unhandled: never = effect;
				return unhandled;
			}
		}
	}

	publish({ type: "viewer-command", command: effect, message });
}
