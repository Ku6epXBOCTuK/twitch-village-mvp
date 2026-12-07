import * as v from "valibot";
import type { CooldownId } from "./chat-policy.js";
import { JOB_COMMANDS, type JobCommandDefinition } from "./job-commands.js";
import type { ChatMessage, ViewerIdentity } from "./viewer.js";
import { chatMessageSchema } from "./viewer.js";
import { type WorkKind, workKindSchema } from "./viewer-state.js";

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

export type JobCommandId = JobCommandDefinition["kind"];

export type ChatCommandId =
	| JobCommandId
	| "bots"
	| "unbots"
	| "me"
	| "react"
	| "donor-add"
	| "donor-remove";

export interface ChatCommandSpec {
	readonly id: ChatCommandId;
	readonly names: readonly string[];
	readonly access?: ChatCommandAccess;
}

function isJobCommand(id: ChatCommandId): id is JobCommandId {
	return JOB_COMMANDS.some((job) => job.kind === id);
}

export const CHAT_COMMANDS: readonly ChatCommandSpec[] = [
	{ id: "bots", names: ["!bots", "!боты"], access: { modOnly: true } },
	{ id: "unbots", names: ["!unbots", "!боты-"], access: { modOnly: true } },
	...JOB_COMMANDS.map(
		(job): ChatCommandSpec => ({
			id: job.kind,
			names: [job.name, ...job.aliases],
		}),
	),
	{
		id: "me",
		names: ["!me", "!я"],
		access: { donorOnly: true, cooldownId: "me:user" },
	},
	{
		id: "react",
		names: ["!react", "!реакция"],
		access: { cooldownId: "react:user" },
	},
	{
		id: "donor-add",
		names: ["!donor add", "!донор добавить"],
		access: { modOnly: true },
	},
	{
		id: "donor-remove",
		names: ["!donor remove", "!донор удалить"],
		access: { modOnly: true },
	},
];

export interface MatchedChatCommand {
	readonly command: ChatCommandSpec;
	readonly argument: string;
}

export function matchChatCommand(text: string): MatchedChatCommand | null {
	const trimmed = text.trim();
	const lowered = trimmed.toLowerCase();
	for (const command of CHAT_COMMANDS) {
		for (const name of command.names) {
			if (lowered === name) return { command, argument: "" };
			if (lowered.startsWith(`${name} `) || lowered.startsWith(`${name}\t`)) {
				return { command, argument: trimmed.slice(name.length).trim() };
			}
		}
	}
	return null;
}

const viewerCommandSchema = v.variant("kind", [
	v.object({ kind: v.literal("bots"), count: v.number() }),
	v.object({ kind: v.literal("unbots") }),
	v.object({ kind: v.literal("job"), work: workKindSchema }),
	v.object({ kind: v.literal("me") }),
	v.object({ kind: v.literal("react") }),
]);

export type ViewerCommand = v.InferOutput<typeof viewerCommandSchema>;

export function resolveViewerCommand(
	command: ChatCommandSpec,
	argument: string,
): ViewerCommand | null {
	if (isJobCommand(command.id)) return { kind: "job", work: command.id };
	switch (command.id) {
		case "bots": {
			const parsed = Number.parseInt(argument, 10);
			const count = Number.isNaN(parsed) ? 5 : Math.max(1, parsed);
			return { kind: "bots", count: Math.min(BOT_LIMIT, count) };
		}
		case "unbots":
			return { kind: "unbots" };
		case "me":
			return { kind: "me" };
		case "react":
			return { kind: "react" };
		default:
			return null;
	}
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
