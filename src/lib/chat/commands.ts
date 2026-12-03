import type { ViewerIdentity } from "#lib/domain/viewer.js";
import type { WorkKind } from "#lib/domain/viewer-state.js";

export interface ViewerCommands {
	joinViewer(identity: ViewerIdentity, options?: { bot?: boolean }): void;
	removeBots(): void;
	assignJob(userId: string, kind: WorkKind): void;
	react(userId: string): void;
	focusViewer(userId: string): void;
}
