import { okAsync, type ResultAsync } from "neverthrow";
import {
	type ViewerRecord,
	viewerRecordContentKey,
} from "#lib/domain/viewer-record.js";
import type { ProfileSyncStore, StorageError, StoragePort } from "./port.js";

const KEY = "viewers";

export class ViewerStore implements ProfileSyncStore {
	private loading: ResultAsync<ViewerRecord[], StorageError> | null = null;
	private readonly stored = new Map<string, ViewerRecord>();
	private readonly pending = new Map<string, ViewerRecord>();

	constructor(private readonly storage: StoragePort<ViewerRecord[]>) {}

	load(): ResultAsync<ViewerRecord[], StorageError> {
		this.loading ??= this.fetch().orTee(() => {
			this.loading = null;
		});
		return this.loading;
	}

	get(userId: string): ViewerRecord | undefined {
		const pending = this.pending.get(userId);
		const stored = this.stored.get(userId);
		if (!pending) return stored;
		if (!pending.state && stored?.state)
			return { ...pending, state: stored.state };
		return pending;
	}

	upsert(records: readonly ViewerRecord[]): void {
		for (const record of records) {
			const existing = this.get(record.userId);
			const next =
				record.state === undefined && existing?.state
					? { ...record, state: existing.state }
					: record;
			const current = this.pending.get(record.userId);
			if (
				current &&
				current.updatedAt >= next.updatedAt &&
				viewerRecordContentKey(current) === viewerRecordContentKey(next)
			) {
				continue;
			}
			this.pending.set(record.userId, next);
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
		return this.storage.load(KEY).map((records) => {
			this.stored.clear();
			for (const record of records) this.stored.set(record.userId, record);
			for (const [userId, pending] of this.pending) {
				const stored = this.stored.get(userId);
				if (!pending.state && stored?.state) {
					this.pending.set(userId, { ...pending, state: stored.state });
				}
			}
			return records;
		});
	}
}
