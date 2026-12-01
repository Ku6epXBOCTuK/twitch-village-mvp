import type { ResultAsync } from "neverthrow";
import type {
	ProfileSyncStore,
	StorageError,
} from "#lib/domain/profile-sync-store.js";

export type { ProfileSyncStore, StorageError };
export type { StorageError as ProfileSyncStorageError };

export function toStorageError(operation: StorageError["operation"]) {
	return (cause: unknown): StorageError => ({ operation, cause });
}

export interface StoragePort<T = unknown> {
	load(key: string): ResultAsync<T, StorageError>;
	save(key: string, value: T): ResultAsync<void, StorageError>;
}

export type StorageTransport<T = unknown> = (channel: string) => StoragePort<T>;
