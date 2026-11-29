import { okAsync, type ResultAsync } from "neverthrow";
import { profileContentKey } from "#lib/domain/viewer.js";
import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { StorageError, StoragePort } from "./port.js";

const KEY = "viewers";

export class ViewerStore {
	private loading: ResultAsync<ViewerRecord[], StorageError> | null = null;
	private readonly pending = new Map<string, ViewerRecord>();

	constructor(private readonly storage: StoragePort<ViewerRecord[]>) {}

	load(): ResultAsync<ViewerRecord[], StorageError> {
		this.loading ??= this.fetch().orTee(() => {
			this.loading = null;
		});
		return this.loading;
	}

	upsert(records: readonly ViewerRecord[]): void {
		for (const record of records) {
			const current = this.pending.get(record.userId);
			if (
				current &&
				current.updatedAt >= record.updatedAt &&
				profileContentKey(current) === profileContentKey(record)
			) {
				continue;
			}
			this.pending.set(record.userId, record);
		}
	}

	hasPending(): boolean {
		return this.pending.size > 0;
	}

	flush(): ResultAsync<void, StorageError> {
		if (!this.hasPending()) return okAsync(undefined);
		const batch = [...this.pending.values()];
		return this.load()
			.andThen(() => this.storage.save(KEY, batch))
			.map(() => {
				for (const record of batch) {
					if (this.pending.get(record.userId) === record) {
						this.pending.delete(record.userId);
					}
				}
			});
	}

	private fetch(): ResultAsync<ViewerRecord[], StorageError> {
		return this.storage.load(KEY);
	}
}
