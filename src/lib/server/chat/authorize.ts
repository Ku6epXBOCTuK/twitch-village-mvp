import {
	type ChatCommandId,
	COMMANDS,
	matchChatCommand,
} from "#lib/domain/chat-command.js";
import { type CommandGate, isDonorLogin } from "#lib/domain/chat-policy.js";
import type { DonorLookup } from "#lib/domain/donors.js";
import type { ChatMessage } from "#lib/domain/viewer.js";

export interface AuthorizeDeps {
	readonly donors: DonorLookup;
	readonly gate: CommandGate;
}

export type DenialReason = "mod-only" | "donor-only" | "cooldown";

export type AuthorizeDecision =
	| { readonly kind: "no-command" }
	| { readonly kind: "denied"; readonly reason: DenialReason }
	| {
			readonly kind: "allowed";
			readonly id: ChatCommandId;
			readonly argument: string;
	  };

export function authorize(
	message: ChatMessage,
	{ donors, gate }: AuthorizeDeps,
): AuthorizeDecision {
	const matched = matchChatCommand(message.text);
	if (!matched) return { kind: "no-command" };

	const access = COMMANDS[matched.id].access;
	if (access?.modOnly === true && !message.isMod) {
		return { kind: "denied", reason: "mod-only" };
	}
	if (
		access?.donorOnly === true &&
		!message.isMod &&
		!isDonorLogin(donors, message.login)
	) {
		return { kind: "denied", reason: "donor-only" };
	}

	const cooldown = access?.cooldown;
	if (cooldown !== undefined) {
		const result = gate.tryAcquire(
			cooldown.id,
			cooldown.policy,
			message.userId,
			message.isMod,
		);
		if (!result.ok) return { kind: "denied", reason: "cooldown" };
	}

	return {
		kind: "allowed",
		id: matched.id,
		argument: matched.argument,
	};
}
