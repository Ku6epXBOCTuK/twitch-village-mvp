import "unplugin-icons/types/svelte";
import type { ChatEventSource } from "#lib/domain/chat-command.js";
import type { ViewersRepo } from "#lib/domain/viewers-repo.js";

declare global {
	namespace App {
		interface Locals {
			viewersRepo: ViewersRepo;
			chatEvents: ChatEventSource;
			channel: string;
			canWriteViewers: boolean;
		}
	}
}

export {};
