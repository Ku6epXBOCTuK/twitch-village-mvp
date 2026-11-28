import type { ResultAsync } from "neverthrow";

export interface StorageError {
	operation: "load" | "save";
	cause: unknown;
}

export function toStorageError(operation: StorageError["operation"]) {
	return (cause: unknown): StorageError => ({ operation, cause });
}

export interface StoragePort {
	load(key: string): ResultAsync<unknown, StorageError>;
	save(key: string, value: unknown): ResultAsync<void, StorageError>;
}

export type StorageTransport = (channel: string) => StoragePort;
