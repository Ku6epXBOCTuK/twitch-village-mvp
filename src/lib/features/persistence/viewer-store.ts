import type { ResultAsync } from "neverthrow";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { StorageError, StoragePort } from "./port.js";

const KEY = "viewers";

export class ViewerStore {
	private loading: ResultAsync<ViewerRecord[], StorageError> | null = null;

	constructor(private readonly storage: StoragePort<ViewerRecord[]>) {}

	load(): ResultAsync<ViewerRecord[], StorageError> {
		this.loading ??= this.fetch().orTee(() => {
			this.loading = null;
		});
		return this.loading;
	}

	private fetch(): ResultAsync<ViewerRecord[], StorageError> {
		return this.storage.load(KEY);
	}

	save(viewers: ViewerRecord[]): ResultAsync<void, StorageError> {
		return this.load().andThen(() => this.storage.save(KEY, viewers));
	}
}
