import type {
	ChatEventHandler,
	ChatEventSource,
} from "#lib/domain/chat-command.js";
import type { CommandGate } from "#lib/domain/chat-policy.js";
import type { DonorRegistry } from "#lib/domain/donors.js";
import { TwurpleChatAdapter } from "./adapter.js";
import { authorize } from "./authorize.js";
import { dispatchChatCommand } from "./dispatch.js";
import type { ChatPort } from "./port.js";

export interface ChatGateway extends ChatEventSource, Disposable {
	connect(): void;
}

export interface ChatGatewayDeps {
	readonly channel: string;
	readonly donors: DonorRegistry;
	readonly gate: CommandGate;
	readonly adapter?: ChatPort;
}

export function createChatGateway(deps: ChatGatewayDeps): ChatGateway {
	const handlers = new Set<ChatEventHandler>();
	let connected = false;

	const publish = (event: Parameters<ChatEventHandler>[0]) => {
		for (const handler of [...handlers]) handler(event);
	};

	const adapter = deps.adapter ?? new TwurpleChatAdapter(deps.channel);
	adapter.onMessage((message) => {
		publish({ type: "message", message });
		const decision = authorize(message, {
			donors: deps.donors,
			gate: deps.gate,
		});
		if (decision.kind === "allowed") {
			dispatchChatCommand(decision.command, message, decision.argument, {
				donors: deps.donors,
				publish,
			});
		}
	});

	return {
		connect() {
			if (connected) return;
			connected = true;
			adapter.connect();
		},
		subscribe(handler) {
			handlers.add(handler);
			return () => {
				handlers.delete(handler);
			};
		},
		[Symbol.dispose]() {
			handlers.clear();
			adapter.disconnect();
			connected = false;
		},
	};
}
