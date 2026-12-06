import type { ChatMessage } from "#lib/domain/viewer.js";

export type ChatMessageHandler = (message: ChatMessage) => void;

export interface ChatPort {
	onMessage(handler: ChatMessageHandler): void;
	connect(): void;
	disconnect(): void;
}
