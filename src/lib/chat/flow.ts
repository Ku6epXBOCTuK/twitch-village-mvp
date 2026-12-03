import { toViewerIdentity } from "#lib/domain/viewer.js";
import type { ViewerCommands } from "./commands.js";
import { COOLDOWNS, type CooldownId, isDonorLogin } from "./config.js";
import { type CommandGate, createCommandGate } from "./cooldowns.js";
import type { ChatMessage, ChatPort } from "./port.js";
import { TwurpleChatAdapter } from "./twurple-adapter.js";

const BOT_LIMIT = 20;

interface Command {
	name: string;
	aliases?: string[];
	modOnly?: boolean;
	donorOnly?: boolean;
	cooldowns?: CooldownId[];
	run: (
		commands: ViewerCommands,
		message: ChatMessage,
		argument: string,
	) => void;
}

const COMMANDS: Command[] = [
	{
		name: "!bots",
		aliases: ["!боты"],
		modOnly: true,
		run: (game, _message, argument) => {
			const parsed = Number.parseInt(argument, 10);
			const count = Math.min(
				BOT_LIMIT,
				Number.isNaN(parsed) ? 5 : Math.max(1, parsed),
			);
			for (let i = 0; i < count; i++) {
				const id = Math.random().toString(36).slice(2, 8);
				game.joinViewer(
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
		modOnly: true,
		run: (game) => game.removeBots(),
	},
	{
		name: "!chop",
		aliases: ["!рубить"],
		run: (game, message) => game.chop(message.userId),
	},
	{
		name: "!plant",
		aliases: ["!сажать"],
		run: (game, message) => game.plant(message.userId),
	},
	{
		name: "!mine",
		aliases: ["!шахта", "!добывать", "!долбить"],
		run: (game, message) => game.mine(message.userId),
	},
	{
		name: "!fish",
		aliases: ["!рыбалка", "!рыбачить"],
		run: (game, message) => game.fish(message.userId),
	},
	{
		name: "!me",
		aliases: ["!я"],
		donorOnly: true,
		cooldowns: ["me:user"],
		run: (commands, message) => commands.focusViewer(message.userId),
	},
	{
		name: "!react",
		aliases: ["!реакция"],
		cooldowns: ["react:user"],
		run: (commands, message) => commands.react(message.userId),
	},
];

function matchCommand(
	text: string,
): { command: Command; argument: string } | null {
	const trimmed = text.trim();
	const lowered = trimmed.toLowerCase();
	for (const command of COMMANDS) {
		const names = [command.name, ...(command.aliases ?? [])];
		for (const name of names) {
			if (lowered === name) return { command, argument: "" };
			if (lowered.startsWith(`${name} `) || lowered.startsWith(`${name}\t`)) {
				return { command, argument: trimmed.slice(name.length).trim() };
			}
		}
	}
	return null;
}

export function handleChatMessage(
	commands: ViewerCommands | null,
	message: ChatMessage,
	gate: CommandGate,
): void {
	commands?.joinViewer(toViewerIdentity(message));

	const matched = matchCommand(message.text);
	if (!matched || !commands) return;
	if (matched.command.modOnly && !message.isMod) return;
	if (
		matched.command.donorOnly &&
		!message.isMod &&
		!isDonorLogin(message.login)
	) {
		return;
	}

	const cooldowns = matched.command.cooldowns ?? [];
	for (const id of cooldowns) {
		const result = gate.check(id, COOLDOWNS[id], message.userId, message.isMod);
		if (!result.ok) return;
	}

	matched.command.run(commands, message, matched.argument);

	for (const id of cooldowns) {
		gate.commit(id, COOLDOWNS[id], message.userId, message.isMod);
	}
}

export function startChatFlow(
	getCommands: () => ViewerCommands | null,
	channel: string,
	adapter: ChatPort = new TwurpleChatAdapter(),
	clock: () => number = Date.now,
): () => void {
	const gate = createCommandGate(clock);
	adapter.onMessage((message) =>
		handleChatMessage(getCommands(), message, gate),
	);
	adapter.connect(channel);
	return () => adapter.disconnect();
}
