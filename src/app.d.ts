import "unplugin-icons/types/svelte";
import type { ChatEventSource } from "#lib/domain/chat-command.js";
import type { GameStateRepo } from "#lib/domain/game-state-repo.js";
import type { FailureCode } from "#lib/failure.js";

declare global {
	namespace App {
		interface Error {
			status: number;
			message: string;
			code: FailureCode;
			operation?: "load" | "save";
		}

		interface Locals {
			gameStateRepo: GameStateRepo;
			chatEvents: ChatEventSource;
			channel: string;
			canWriteViewers: boolean;
		}
	}
}

export {};
