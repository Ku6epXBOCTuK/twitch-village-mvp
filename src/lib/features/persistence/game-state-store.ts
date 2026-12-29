import { okAsync, type ResultAsync } from "neverthrow";
import {
	type PersistedState,
	PERSISTED_STATE_VERSION,
	type SeasonState,
} from "#lib/domain/persisted-state.js";
import { DEFAULT_SEASON } from "#lib/domain/season.js";
import {
	mergeViewerData,
	type ViewerData,
	viewerDataContentKey,
} from "#lib/domain/viewer-record.js";
import type { Failure, GameStateTransport, ProfileSyncStore } from "./port.js";

export class GameStateStore implements ProfileSyncStore {
	private loading: ResultAsync<PersistedState, Failure> | null = null;
	private readonly stored = new Map<string, ViewerData>();
	private season: SeasonState = { current: DEFAULT_SEASON };
	private readonly pending = new Map<string, ViewerData>();
	private pendingSeason: SeasonState | null = null;
	private prunePending = false;
	private loaded = false;
	private writeId: string | null = null;

	constructor(
		private readonly storage: GameStateTransport,
		private readonly newWriteId: () => string = () => crypto.randomUUID(),
	) {}

	load(): ResultAsync<PersistedState, Failure> {
		this.loading ??= this.fetch().orTee(() => {
			this.loading = null;
		});
		return this.loading;
	}

	get(userId: string): ViewerData | undefined {
		const stored = this.stored.get(userId);
		const pending = this.pending.get(userId);
		if (!pending) return stored;
		return mergeViewerData(stored, pending);
	}

	upsert(records: readonly ViewerData[]): void {
		for (const data of records) {
			const pending = this.pending.get(data.userId);
			const merged = pending ? mergeViewerData(pending, data) : data;
			if (
				pending &&
				viewerDataContentKey(pending) === viewerDataContentKey(merged)
			) {
				continue;
			}
			this.pending.set(data.userId, merged);
		}
	}

	prune(): void {
		this.prunePending = true;
	}

	setSeason(season: SeasonState): void {
		if (season.current === (this.pendingSeason ?? this.season).current) return;
		this.pendingSeason = season;
	}

	hasPending(): boolean {
		return (
			this.pending.size > 0 || this.pendingSeason !== null || this.prunePending
		);
	}

	flush(): ResultAsync<void, Failure> {
		if (!this.hasPending()) return okAsync(undefined);
		const writeId = (this.writeId ??= this.newWriteId());
		return this.load().andThen(() => {
			const batch = this.snapshot();
			return this.storage.save(batch, writeId).map((state) => {
				this.applySnapshot(state);
				for (const viewer of batch.viewers) {
					if (this.pending.get(viewer.userId) === viewer) {
						this.pending.delete(viewer.userId);
					}
				}
				if (
					this.pendingSeason &&
					this.pendingSeason.current === batch.season.current
				) {
					this.pendingSeason = null;
				}
				this.prunePending = false;
				this.writeId = null;
			});
		});
	}

	private snapshot(): PersistedState {
		const viewers = new Map<string, ViewerData>(this.stored);
		for (const [userId, data] of this.pending) {
			viewers.set(userId, mergeViewerData(viewers.get(userId), data));
		}
		return {
			version: PERSISTED_STATE_VERSION,
			season: this.pendingSeason ?? this.season,
			viewers: [...viewers.values()],
		};
	}

	private fetch(): ResultAsync<PersistedState, Failure> {
		return this.storage.load().map((state) => {
			const firstLoad = !this.loaded;
			this.applySnapshot(state);
			this.loaded = true;
			if (firstLoad) this.prunePending = true;
			return state;
		});
	}

	private applySnapshot(state: PersistedState): void {
		this.stored.clear();
		for (const viewer of state.viewers) this.stored.set(viewer.userId, viewer);
		this.season = state.season;
	}
}
