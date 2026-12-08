import { ChatClient } from "@twurple/chat";
import { describeError, logger } from "#lib/logger.js";
import type { ChatMessageHandler, ChatPort } from "./port.js";

export class TwurpleChatAdapter implements ChatPort {
	private client: ChatClient | null = null;
	private handler: ChatMessageHandler | null = null;

	constructor(private readonly channel: string) {}

	onMessage(handler: ChatMessageHandler): void {
		this.handler = handler;
	}

	connect(): void {
		if (this.client) return;
		const client = new ChatClient({ channels: [this.channel] });
		client.onDisconnect((manually, reason) => {
			if (!manually && reason) {
				logger.error("[chat] disconnected", describeError(reason));
			}
		});
		client.onMessage((chan, _user, text, msg) => {
			this.handler?.({
				channel: chan,
				userId: msg.userInfo.userId,
				user: msg.userInfo.displayName,
				login: msg.userInfo.userName,
				text,
				isMod: msg.userInfo.isMod || msg.userInfo.isBroadcaster,
			});
		});
		client.connect();
		this.client = client;
	}

	disconnect(): void {
		this.client?.quit();
		this.client = null;
	}
}
