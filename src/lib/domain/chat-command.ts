import * as v from "valibot";
import type { CooldownId, CooldownPolicy } from "./chat-policy.js";
import { type DonorLogin, parseDonorLogin } from "./donors.js";
import type { ChatMessage, ViewerIdentity } from "./viewer.js";
import { chatMessageSchema } from "./viewer.js";
import { WORKS, type WorkKind, workKindSchema } from "./work.js";

export interface ViewerCommands {
	joinViewer(identity: ViewerIdentity, options?: { bot?: boolean }): void;
	removeBots(): void;
	assignJob(userId: string, kind: WorkKind): void;
	react(userId: string): void;
	focusViewer(userId: string): void;
}

export const BOT_LIMIT = 20;

export interface ChatCommandCooldown {
	readonly id: CooldownId;
	readonly policy: CooldownPolicy;
}

export interface ChatCommandAccess {
	readonly modOnly?: boolean;
	readonly donorOnly?: boolean;
	readonly cooldown?: ChatCommandCooldown;
}

export type ViewerCommand =
	| { readonly kind: "bots"; readonly count: number }
	| { readonly kind: "unbots" }
	| { readonly kind: "job"; readonly work: WorkKind }
	| { readonly kind: "me" }
	| { readonly kind: "react" };

export type CommandEffect =
	| ViewerCommand
	| { readonly kind: "donor-add"; readonly login: DonorLogin }
	| { readonly kind: "donor-remove"; readonly login: DonorLogin };

export interface ChatCommandSpec<
	E extends { readonly kind: string } = CommandEffect,
> {
	readonly names: readonly string[];
	readonly usage: string;
	readonly aliasUsage: string;
	readonly description: string;
	readonly access?: ChatCommandAccess;
	readonly effectKind: E["kind"];
	readonly effectSchema: v.GenericSchema<E, E>;
	resolve(argument: string): E | null;
}

export type ChatCommandId =
	| WorkKind
	| "bots"
	| "unbots"
	| "me"
	| "react"
	| "donor-add"
	| "donor-remove";

function command<E extends CommandEffect>(
	definition: ChatCommandSpec<E>,
): ChatCommandSpec<E> {
	return definition;
}

const botsEffectSchema = v.object({
	kind: v.literal("bots"),
	count: v.number(),
});
const unbotsEffectSchema = v.object({ kind: v.literal("unbots") });
const meEffectSchema = v.object({ kind: v.literal("me") });
const reactEffectSchema = v.object({ kind: v.literal("react") });
const donorAddEffectSchema = v.object({
	kind: v.literal("donor-add"),
	login: v.pipe(v.string(), v.minLength(1), v.toLowerCase()),
});
const donorRemoveEffectSchema = v.object({
	kind: v.literal("donor-remove"),
	login: v.pipe(v.string(), v.minLength(1), v.toLowerCase()),
});

export const COMMANDS = {
	bots: command({
		names: ["!bots", "!боты"],
		usage: "!bots [N]",
		aliasUsage: "!боты [N]",
		description: "добавить N ботов (только модераторам)",
		access: { modOnly: true },
		effectKind: "bots",
		effectSchema: botsEffectSchema,
		resolve(argument) {
			const parsed = Number.parseInt(argument, 10);
			const count = Number.isNaN(parsed) ? 5 : Math.max(1, parsed);
			return { kind: "bots", count: Math.min(BOT_LIMIT, count) };
		},
	}),
	unbots: command({
		names: ["!unbots", "!боты-"],
		usage: "!unbots",
		aliasUsage: "!боты-",
		description: "убрать ботов (только модераторам)",
		access: { modOnly: true },
		effectKind: "unbots",
		effectSchema: unbotsEffectSchema,
		resolve: () => ({ kind: "unbots" }),
	}),
	...WORKS,
	me: command({
		names: ["!me", "!я"],
		usage: "!me",
		aliasUsage: "!я",
		description: "эффект выделения зрителя (кд 30 мин)",
		access: {
			donorOnly: true,
			cooldown: {
				id: "me:user",
				policy: { scope: "user", durationMs: 30 * 60_000, exemptMods: true },
			},
		},
		effectKind: "me",
		effectSchema: meEffectSchema,
		resolve: () => ({ kind: "me" }),
	}),
	react: command({
		names: ["!react", "!реакция"],
		usage: "!react",
		aliasUsage: "!реакция",
		description: "реакция зрителя (кд 3 с)",
		access: {
			cooldown: {
				id: "react:user",
				policy: { scope: "user", durationMs: 3_000, exemptMods: false },
			},
		},
		effectKind: "react",
		effectSchema: reactEffectSchema,
		resolve: () => ({ kind: "react" }),
	}),
	"donor-add": command({
		names: ["!donor add", "!донор добавить"],
		usage: "!donor add <login>",
		aliasUsage: "!донор добавить <login>",
		description: "добавить донора (только модераторам)",
		access: { modOnly: true },
		effectKind: "donor-add",
		effectSchema: donorAddEffectSchema,
		resolve(argument) {
			const login = parseDonorLogin(argument);
			return login === null ? null : { kind: "donor-add", login };
		},
	}),
	"donor-remove": command({
		names: ["!donor remove", "!донор удалить"],
		usage: "!donor remove <login>",
		aliasUsage: "!донор удалить <login>",
		description: "удалить донора (только модераторам)",
		access: { modOnly: true },
		effectKind: "donor-remove",
		effectSchema: donorRemoveEffectSchema,
		resolve(argument) {
			const login = parseDonorLogin(argument);
			return login === null ? null : { kind: "donor-remove", login };
		},
	}),
} as const satisfies Record<ChatCommandId, ChatCommandSpec>;

export const CHAT_COMMAND_IDS = Object.keys(COMMANDS) as ChatCommandId[];

export interface MatchedChatCommand {
	readonly id: ChatCommandId;
	readonly argument: string;
}

export function matchChatCommand(text: string): MatchedChatCommand | null {
	const trimmed = text.trim();
	const lowered = trimmed.toLowerCase();
	for (const id of CHAT_COMMAND_IDS) {
		for (const name of COMMANDS[id].names) {
			if (lowered === name) return { id, argument: "" };
			if (lowered.startsWith(`${name} `) || lowered.startsWith(`${name}\t`)) {
				return { id, argument: trimmed.slice(name.length).trim() };
			}
		}
	}
	return null;
}

export function resolveCommand(
	id: ChatCommandId,
	argument: string,
): CommandEffect | null {
	return COMMANDS[id].resolve(argument);
}

export function applyViewerCommand(
	commands: ViewerCommands,
	message: ChatMessage,
	command: ViewerCommand,
): void {
	switch (command.kind) {
		case "bots":
			for (let i = 0; i < command.count; i++) {
				const id = Math.random().toString(36).slice(2, 8);
				commands.joinViewer(
					{
						userId: `bot-${id}`,
						user: `бот-${id}`,
						login: `bot-${id}`,
					},
					{ bot: true },
				);
			}
			return;
		case "unbots":
			commands.removeBots();
			return;
		case "job":
			commands.assignJob(message.userId, command.work);
			return;
		case "me":
			commands.focusViewer(message.userId);
			return;
		case "react":
			commands.react(message.userId);
			return;
	}
}

export const viewerCommandSchema = v.variant("kind", [
	botsEffectSchema,
	unbotsEffectSchema,
	v.object({ kind: v.literal("job"), work: workKindSchema }),
	meEffectSchema,
	reactEffectSchema,
]);

export type ViewerCommandSchema = typeof viewerCommandSchema;

const chatMessageEventSchema = v.object({
	type: v.literal("message"),
	message: chatMessageSchema,
});

const viewerCommandEventSchema = v.object({
	type: v.literal("viewer-command"),
	command: viewerCommandSchema,
	message: chatMessageSchema,
});

export const chatEventSchema = v.variant("type", [
	chatMessageEventSchema,
	viewerCommandEventSchema,
]);

export type ChatEvent = v.InferOutput<typeof chatEventSchema>;
export type ChatEventHandler = (event: ChatEvent) => void;

export interface ChatEventSource {
	subscribe(handler: ChatEventHandler): () => void;
}
