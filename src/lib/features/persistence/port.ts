import type { ResultAsync } from "neverthrow";

export interface StorageError {
	operation: "load" | "save";
	cause: unknown;
}

export function toStorageError(operation: StorageError["operation"]) {
	return (cause: unknown): StorageError => ({ operation, cause });
}

export interface StoragePort<T = unknown> {
	load(key: string): ResultAsync<T, StorageError>;
	save(key: string, value: T): ResultAsync<void, StorageError>;
}

export type StorageTransport<T = unknown> = (channel: string) => StoragePort<T>;
