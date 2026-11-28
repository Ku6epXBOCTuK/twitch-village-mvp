import { ResultAsync } from "neverthrow";
import { type StorageError, type StoragePort, toStorageError } from "./port.js";

const PREFIX = "twitch-village:";

export class LocalStorageAdapter implements StoragePort {
	load(key: string): ResultAsync<unknown, StorageError> {
		return ResultAsync.fromPromise(
			Promise.resolve().then(() => {
				const raw = localStorage.getItem(PREFIX + key);
				return raw === null ? null : (JSON.parse(raw) as unknown);
			}),
			toStorageError("load"),
		);
	}

	save(key: string, value: unknown): ResultAsync<void, StorageError> {
		return ResultAsync.fromPromise(
			Promise.resolve().then(() => {
				localStorage.setItem(PREFIX + key, JSON.stringify(value));
			}),
			toStorageError("save"),
		);
	}
}
