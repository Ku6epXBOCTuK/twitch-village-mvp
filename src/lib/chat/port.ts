export type { ChatMessage } from "#lib/domain/viewer.js";

import type { ChatMessage } from "#lib/domain/viewer.js";

export type ChatMessageHandler = (message: ChatMessage) => void;

export interface ChatPort {
	connect(channel: string): void;
	disconnect(): void;
	onMessage(handler: ChatMessageHandler): void;
}
