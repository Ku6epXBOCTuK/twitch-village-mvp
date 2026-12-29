import * as v from "valibot";
import type { CooldownId, CooldownPolicy } from "./chat-policy.js";
import { parseDonorLogin } from "./donors.js";
import { SEASONS } from "./season.js";
import type { ChatMessage } from "./viewer.js";
import { chatMessageSchema } from "./viewer.js";
import { WORKS } from "./work.js";

export interface ViewerPresencePort {
	observe(message: ChatMessage): void;
}

export interface ViewerCommandExecutor {
	execute(effect: ClientEffect, message: ChatMessage): void;
}

export type ChatPort = ViewerPresencePort & ViewerCommandExecutor;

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

export type CommandTarget = "viewer" | "world" | "server";

export interface ChatCommandSpec<
	E extends { readonly kind: string },
	S extends v.GenericSchema<E, E> = v.GenericSchema<E, E>,
> {
	readonly names: readonly string[];
	readonly usage: string;
	readonly aliasUsage: string;
	readonly description: string;
	readonly access?: ChatCommandAccess;
	readonly target: CommandTarget;
	readonly effectKind: E["kind"];
	readonly effectSchema: S;
	resolve(argument: string): E | null;
}

type CommandEntry = {
	readonly names: readonly string[];
	readonly usage: string;
	readonly aliasUsage: string;
	readonly description: string;
	readonly access?: ChatCommandAccess;
	readonly target: CommandTarget;
	readonly effectKind: string;
	readonly effectSchema: v.GenericSchema;
	resolve(argument: string): { readonly kind: string } | null;
};

type RegisteredCommand<C extends CommandEntry> = {
	readonly names: readonly string[];
	readonly usage: string;
	readonly aliasUsage: string;
	readonly description: string;
	readonly access?: ChatCommandAccess;
	readonly target: C["target"];
	readonly effectKind: C["effectKind"];
	readonly effectSchema: C["effectSchema"];
	resolve: C["resolve"];
};

function defineCommands<const C extends Record<string, CommandEntry>>(
	commands: C,
): { [K in keyof C]: RegisteredCommand<C[K]> } {
	return commands;
}

const botsEffectSchema = v.object({
	kind: v.literal("bots"),
	count: v.number(),
});
const unbotsEffectSchema = v.object({ kind: v.literal("unbots") });
const meEffectSchema = v.object({ kind: v.literal("me") });
const reactEffectSchema = v.object({ kind: v.literal("react") });
const cancelJobEffectSchema = v.object({ kind: v.literal("cancel-job") });
const donorAddEffectSchema = v.object({
	kind: v.literal("donor-add"),
	login: v.pipe(v.string(), v.minLength(1), v.toLowerCase()),
});
const donorRemoveEffectSchema = v.object({
	kind: v.literal("donor-remove"),
	login: v.pipe(v.string(), v.minLength(1), v.toLowerCase()),
});
const seasonEffectSchema = v.object({
	kind: v.literal("season"),
	season: v.picklist(SEASONS),
});

type SeasonEffect = v.InferOutput<typeof seasonEffectSchema>;
type BotsEffect = v.InferOutput<typeof botsEffectSchema>;
type UnbotsEffect = v.InferOutput<typeof unbotsEffectSchema>;
type MeEffect = v.InferOutput<typeof meEffectSchema>;
type ReactEffect = v.InferOutput<typeof reactEffectSchema>;
type CancelJobEffect = v.InferOutput<typeof cancelJobEffectSchema>;
type DonorAddEffect = v.InferOutput<typeof donorAddEffectSchema>;
type DonorRemoveEffect = v.InferOutput<typeof donorRemoveEffectSchema>;

export const COMMANDS = defineCommands({
	bots: {
		names: ["!bots", "!боты"],
		usage: "!bots [N]",
		aliasUsage: "!боты [N]",
		description: "добавить N ботов (только модераторам)",
		access: { modOnly: true },
		target: "viewer",
		effectKind: "bots",
		effectSchema: botsEffectSchema,
		resolve(argument) {
			const parsed = Number.parseInt(argument, 10);
			const count = Number.isNaN(parsed) ? 5 : Math.max(1, parsed);
			return { kind: "bots", count: Math.min(BOT_LIMIT, count) };
		},
	} satisfies ChatCommandSpec<BotsEffect, typeof botsEffectSchema>,
	unbots: {
		names: ["!unbots", "!боты-"],
		usage: "!unbots",
		aliasUsage: "!боты-",
		description: "убрать ботов (только модераторам)",
		access: { modOnly: true },
		target: "viewer",
		effectKind: "unbots",
		effectSchema: unbotsEffectSchema,
		resolve: () => ({ kind: "unbots" }),
	} satisfies ChatCommandSpec<UnbotsEffect, typeof unbotsEffectSchema>,
	...WORKS,
	me: {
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
		target: "viewer",
		effectKind: "me",
		effectSchema: meEffectSchema,
		resolve: () => ({ kind: "me" }),
	} satisfies ChatCommandSpec<MeEffect, typeof meEffectSchema>,
	react: {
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
		target: "viewer",
		effectKind: "react",
		effectSchema: reactEffectSchema,
		resolve: () => ({ kind: "react" }),
	} satisfies ChatCommandSpec<ReactEffect, typeof reactEffectSchema>,
	"cancel-job": {
		names: ["!отдыхать", "!rest"],
		usage: "!отдыхать",
		aliasUsage: "!rest",
		description: "прервать текущую работу зрителя",
		target: "viewer",
		effectKind: "cancel-job",
		effectSchema: cancelJobEffectSchema,
		resolve: () => ({ kind: "cancel-job" }),
	} satisfies ChatCommandSpec<CancelJobEffect, typeof cancelJobEffectSchema>,
	"donor-add": {
		names: ["!donor add", "!донор добавить"],
		usage: "!donor add <login>",
		aliasUsage: "!донор добавить <login>",
		description: "добавить донора (только модераторам)",
		access: { modOnly: true },
		target: "server",
		effectKind: "donor-add",
		effectSchema: donorAddEffectSchema,
		resolve(argument) {
			const login = parseDonorLogin(argument);
			return login === null ? null : { kind: "donor-add", login };
		},
	} satisfies ChatCommandSpec<DonorAddEffect, typeof donorAddEffectSchema>,
	"donor-remove": {
		names: ["!donor remove", "!донор удалить"],
		usage: "!donor remove <login>",
		aliasUsage: "!донор удалить <login>",
		description: "удалить донора (только модераторам)",
		access: { modOnly: true },
		target: "server",
		effectKind: "donor-remove",
		effectSchema: donorRemoveEffectSchema,
		resolve(argument) {
			const login = parseDonorLogin(argument);
			return login === null ? null : { kind: "donor-remove", login };
		},
	} satisfies ChatCommandSpec<
		DonorRemoveEffect,
		typeof donorRemoveEffectSchema
	>,
	winter: {
		names: ["!зима", "!winter"],
		usage: "!зима",
		aliasUsage: "!winter",
		description: "включить зиму",
		target: "world",
		effectKind: "season",
		effectSchema: seasonEffectSchema,
		resolve: (): SeasonEffect => ({ kind: "season", season: "winter" }),
	} satisfies ChatCommandSpec<SeasonEffect, typeof seasonEffectSchema>,
	summer: {
		names: ["!лето", "!summer"],
		usage: "!лето",
		aliasUsage: "!summer",
		description: "включить лето",
		target: "world",
		effectKind: "season",
		effectSchema: seasonEffectSchema,
		resolve: (): SeasonEffect => ({ kind: "season", season: "summer" }),
	} satisfies ChatCommandSpec<SeasonEffect, typeof seasonEffectSchema>,
});

export type ChatCommandId = keyof typeof COMMANDS;

type EffectOf<K extends ChatCommandId> = v.InferOutput<
	(typeof COMMANDS)[K]["effectSchema"]
>;

export type ChatCommandEffect = {
	[K in ChatCommandId]: EffectOf<K>;
}[ChatCommandId];

type KindOf<K extends ChatCommandId> = (typeof COMMANDS)[K]["effectKind"];

export type ClientCommandId = {
	[K in ChatCommandId]: (typeof COMMANDS)[K]["target"] extends "server"
		? never
		: K;
}[ChatCommandId];

export type ServerCommandId = Exclude<ChatCommandId, ClientCommandId>;

export type ClientEffect = Extract<
	ChatCommandEffect,
	{ readonly kind: KindOf<ClientCommandId> }
>;

export type ServerEffect = Extract<
	ChatCommandEffect,
	{ readonly kind: KindOf<ServerCommandId> }
>;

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
): ChatCommandEffect | null {
	return COMMANDS[id].resolve(argument);
}

function isClientCommandId(id: ChatCommandId): id is ClientCommandId {
	return COMMANDS[id].target !== "server";
}

const clientEffectSchemas = [
	...new Set(
		CHAT_COMMAND_IDS.filter(isClientCommandId).map(
			(id) => COMMANDS[id].effectSchema,
		),
	),
];

export const clientCommandSchema = v.variant("kind", clientEffectSchemas);

export type ClientCommandSchema = typeof clientCommandSchema;

const chatMessageEventSchema = v.object({
	type: v.literal("message"),
	message: chatMessageSchema,
});

const viewerCommandEventSchema = v.object({
	type: v.literal("viewer-command"),
	command: clientCommandSchema,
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
