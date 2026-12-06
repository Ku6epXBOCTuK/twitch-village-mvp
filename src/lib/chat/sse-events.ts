import * as v from "valibot";
import {
	type ChatEventHandler,
	type ChatEventSource,
	chatEventSchema,
} from "#lib/domain/chat-command.js";

export class SseChatEventSource implements ChatEventSource {
	subscribe(handler: ChatEventHandler): () => void {
		const source = new EventSource("/api/chat/events");
		const onMessage = (event: MessageEvent<string>) => {
			let raw: unknown;
			try {
				raw = JSON.parse(event.data);
			} catch {
				return;
			}
			const result = v.safeParse(chatEventSchema, raw);
			if (result.success) handler(result.output);
		};
		source.addEventListener("message", onMessage);
		return () => {
			source.removeEventListener("message", onMessage);
			source.close();
		};
	}
}
