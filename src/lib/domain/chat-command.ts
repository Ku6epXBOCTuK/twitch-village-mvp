import * as v from "valibot";
import type { CooldownId } from "./chat-policy.js";
import { JOB_COMMANDS } from "./job-commands.js";
import type { ChatMessage, ViewerIdentity } from "./viewer.js";
import { chatMessageSchema } from "./viewer.js";
import type { WorkKind } from "./viewer-state.js";

export interface ViewerCommands {
	joinViewer(identity: ViewerIdentity, options?: { bot?: boolean }): void;
	removeBots(): void;
	assignJob(userId: string, kind: WorkKind): void;
	react(userId: string): void;
	focusViewer(userId: string): void;
}

export const BOT_LIMIT = 20;

export interface ChatCommandAccess {
	readonly modOnly?: boolean;
	readonly donorOnly?: boolean;
	readonly cooldownId?: CooldownId;
}

export interface ChatCommand {
	readonly name: string;
	readonly aliases: readonly string[];
	readonly access?: ChatCommandAccess;
	readonly run: (
		commands: ViewerCommands,
		message: ChatMessage,
		argument: string,
	) => void;
}

export const CHAT_COMMANDS: readonly ChatCommand[] = [
	{
		name: "!bots",
		aliases: ["!боты"],
		access: { modOnly: true },
		run: (commands, _message, argument) => {
			const parsed = Number.parseInt(argument, 10);
			const count = Math.min(
				BOT_LIMIT,
				Number.isNaN(parsed) ? 5 : Math.max(1, parsed),
			);
			for (let i = 0; i < count; i++) {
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
		},
	},
	{
		name: "!unbots",
		aliases: ["!боты-"],
		access: { modOnly: true },
		run: (commands) => commands.removeBots(),
	},
	...JOB_COMMANDS.map(
		(job): ChatCommand => ({
			name: job.name,
			aliases: job.aliases,
			run: (commands, message) => commands.assignJob(message.userId, job.kind),
		}),
	),
	{
		name: "!me",
		aliases: ["!я"],
		access: { donorOnly: true, cooldownId: "me:user" },
		run: (commands, message) => commands.focusViewer(message.userId),
	},
	{
		name: "!react",
		aliases: ["!реакция"],
		access: { cooldownId: "react:user" },
		run: (commands, message) => commands.react(message.userId),
	},
];

export function matchChatCommand(
	text: string,
): { command: ChatCommand; argument: string } | null {
	const trimmed = text.trim();
	const lowered = trimmed.toLowerCase();
	for (const command of CHAT_COMMANDS) {
		for (const name of [command.name, ...command.aliases]) {
			if (lowered === name) return { command, argument: "" };
			if (lowered.startsWith(`${name} `) || lowered.startsWith(`${name}\t`)) {
				return { command, argument: trimmed.slice(name.length).trim() };
			}
		}
	}
	return null;
}

export function findChatCommand(name: string): ChatCommand | undefined {
	return CHAT_COMMANDS.find((command) => command.name === name);
}

const chatMessageEventSchema = v.object({
	type: v.literal("message"),
	message: chatMessageSchema,
});

const chatCommandEventSchema = v.object({
	type: v.literal("command"),
	commandName: v.string(),
	message: chatMessageSchema,
	argument: v.string(),
});

export const chatEventSchema = v.variant("type", [
	chatMessageEventSchema,
	chatCommandEventSchema,
]);

export type ChatEvent = v.InferOutput<typeof chatEventSchema>;
export type ChatEventHandler = (event: ChatEvent) => void;

export interface ChatEventSource {
	subscribe(handler: ChatEventHandler): () => void;
}
