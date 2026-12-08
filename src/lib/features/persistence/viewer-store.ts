import { okAsync, type ResultAsync } from "neverthrow";
import {
	mergeViewerData,
	type ViewerData,
	type ViewerRecord,
	viewerRecordContentKey,
} from "#lib/domain/viewer-record.js";
import type {
	ProfileSyncStore,
	StorageError,
	ViewerTransport,
} from "./port.js";

export class ViewerStore implements ProfileSyncStore {
	private loading: ResultAsync<ViewerRecord[], StorageError> | null = null;
	private readonly stored = new Map<string, ViewerRecord>();
	private readonly pending = new Map<string, ViewerData>();
	private writeId: string | null = null;

	constructor(
		private readonly storage: ViewerTransport,
		private readonly newWriteId: () => string = () => crypto.randomUUID(),
	) {}

	load(): ResultAsync<ViewerRecord[], StorageError> {
		this.loading ??= this.fetch().orTee(() => {
			this.loading = null;
		});
		return this.loading;
	}

	get(userId: string): ViewerRecord | undefined {
		const stored = this.stored.get(userId);
		const pending = this.pending.get(userId);
		if (!pending) return stored;
		return {
			...mergeViewerData(stored, pending),
			revision: stored?.revision ?? 0,
		};
	}

	upsert(records: readonly ViewerData[]): void {
		for (const data of records) {
			const pending = this.pending.get(data.userId);
			const merged = pending ? mergeViewerData(pending, data) : data;
			if (
				pending &&
				viewerRecordContentKey(pending) === viewerRecordContentKey(merged)
			) {
				continue;
			}
			this.pending.set(data.userId, merged);
		}
	}

	hasPending(): boolean {
		return this.pending.size > 0;
	}

	flush(): ResultAsync<void, StorageError> {
		if (!this.hasPending()) return okAsync(undefined);
		const batch = [...this.pending.values()];
		const writeId = (this.writeId ??= this.newWriteId());
		return this.fetch()
			.andThen(() => this.storage.save(batch, writeId))
			.map((records) => {
				this.applySnapshot(records);
				for (const data of batch) {
					if (this.pending.get(data.userId) === data) {
						this.pending.delete(data.userId);
					}
				}
				this.writeId = null;
			});
	}

	private fetch(): ResultAsync<ViewerRecord[], StorageError> {
		return this.storage.load().map((records) => {
			this.applySnapshot(records);
			return records;
		});
	}

	private applySnapshot(records: readonly ViewerRecord[]): void {
		this.stored.clear();
		for (const record of records) this.stored.set(record.userId, record);
	}
}
