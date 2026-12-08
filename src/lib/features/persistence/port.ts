import type { ResultAsync } from "neverthrow";
import type { ViewerData, ViewerRecord } from "#lib/domain/viewer-record.js";

export type { ProfileSyncStore } from "#lib/domain/profile-sync-store.js";

export interface StorageError {
	operation: "load" | "save";
	cause: unknown;
}

export function toStorageError(operation: StorageError["operation"]) {
	return (cause: unknown): StorageError => ({ operation, cause });
}

export interface ViewerTransport {
	load(): ResultAsync<ViewerRecord[], StorageError>;
	save(
		viewers: readonly ViewerData[],
		writeId: string,
	): ResultAsync<ViewerRecord[], StorageError>;
}
