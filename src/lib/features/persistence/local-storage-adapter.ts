import { ResultAsync } from "neverthrow";
import { type StorageError, type StoragePort, toStorageError } from "./port.js";

const PREFIX = "twitch-village:";

export class LocalStorageAdapter<T> implements StoragePort<T> {
	constructor(
		private readonly decode: (raw: unknown) => T,
		private readonly merge?: (stored: T, incoming: T) => T,
	) {}

	load(key: string): ResultAsync<T, StorageError> {
		return ResultAsync.fromPromise(
			Promise.resolve().then(() => this.read(key)),
			toStorageError("load"),
		);
	}

	save(key: string, value: T): ResultAsync<void, StorageError> {
		return ResultAsync.fromPromise(
			Promise.resolve().then(() => {
				const next = this.merge ? this.merge(this.read(key), value) : value;
				localStorage.setItem(PREFIX + key, JSON.stringify(next));
			}),
			toStorageError("save"),
		);
	}

	private read(key: string): T {
		const raw = localStorage.getItem(PREFIX + key);
		return this.decode(raw === null ? null : JSON.parse(raw));
	}
}
