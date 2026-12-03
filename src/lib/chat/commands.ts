import type { ViewerIdentity } from "#lib/domain/viewer.js";

export interface ViewerCommands {
	joinViewer(identity: ViewerIdentity, options?: { bot?: boolean }): void;
	removeBots(): void;
	chop(userId: string): void;
	plant(userId: string): void;
	mine(userId: string): void;
	fish(userId: string): void;
	react(userId: string): void;
	focusViewer(userId: string): void;
}
