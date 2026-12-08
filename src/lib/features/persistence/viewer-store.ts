import { okAsync, type ResultAsync } from "neverthrow";
import {
	mergeViewerRecord,
	type ViewerData,
	type ViewerRecord,
	viewerRecordContentKey,
} from "#lib/domain/viewer-record.js";
import type { ProfileSyncStore, StorageError, StoragePort } from "./port.js";

const KEY = "viewers";

export class ViewerStore implements ProfileSyncStore {
	private loading: ResultAsync<ViewerRecord[], StorageError> | null = null;
	private readonly stored = new Map<string, ViewerRecord>();
	private readonly pending = new Map<string, ViewerRecord>();
	private revision = 0;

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
		if (!stored) return pending;
		return mergeViewerRecord(stored, pending);
	}

	upsert(records: readonly ViewerData[]): void {
		for (const data of records) {
			const pending = this.pending.get(data.userId);
			if (
				pending &&
				viewerRecordContentKey(pending) === viewerRecordContentKey(data)
			) {
				continue;
			}
			const existing = this.get(data.userId);
			const incoming: ViewerRecord = { ...data, revision: ++this.revision };
			const merged = mergeViewerRecord(existing, incoming);
			if (merged === existing) continue;
			this.pending.set(data.userId, merged);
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
					this.stored.set(record.userId, record);
					if (this.pending.get(record.userId) === record) {
						this.pending.delete(record.userId);
					}
				}
			});
	}

	private fetch(): ResultAsync<ViewerRecord[], StorageError> {
		return this.storage.load(KEY).map((records) => {
			this.stored.clear();
			for (const record of records) {
				this.stored.set(record.userId, record);
				if (record.revision > this.revision) this.revision = record.revision;
			}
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
