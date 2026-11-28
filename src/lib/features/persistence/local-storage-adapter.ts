import { ResultAsync } from "neverthrow";
import { type StorageError, type StoragePort, toStorageError } from "./port.js";

const PREFIX = "twitch-village:";

export class LocalStorageAdapter<T> implements StoragePort<T> {
	constructor(private readonly decode: (raw: unknown) => T) {}

	load(key: string): ResultAsync<T, StorageError> {
		return ResultAsync.fromPromise(
			Promise.resolve().then(() => {
				const raw = localStorage.getItem(PREFIX + key);
				return this.decode(raw === null ? null : JSON.parse(raw));
			}),
			toStorageError("load"),
		);
	}

	save(key: string, value: T): ResultAsync<void, StorageError> {
		return ResultAsync.fromPromise(
			Promise.resolve().then(() => {
				localStorage.setItem(PREFIX + key, JSON.stringify(value));
			}),
			toStorageError("save"),
		);
	}
}
