import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { ViewerStore } from "#lib/features/persistence/index.js";
import { logger } from "#lib/logger.js";

const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000] as const;

export interface ProfileSyncDeps {
	store: ViewerStore;
	restore: (records: readonly ViewerRecord[]) => void;
	snapshot: () => ViewerRecord[];
	isDirty: () => boolean;
	markSynced: () => void;
	signal?: AbortSignal;
}

export interface ProfileSync extends Disposable {
	start(): void;
	tick(dt: number): void;
	dispose(): void;
}

export function createProfileSync(deps: ProfileSyncDeps): ProfileSync {
	let running = false;
	let rerun = false;
	let pending = false;
	let disposed = false;
	let retryIndex = 0;
	let retryIn = 0;

	const stopped = () => disposed || deps.signal?.aborted === true;

	const scheduleRetry = () => {
		retryIn = RETRY_DELAYS_MS[
			Math.min(retryIndex, RETRY_DELAYS_MS.length - 1)
		] as number;
		retryIndex += 1;
		pending = false;
		rerun = false;
	};

	const run = async (): Promise<void> => {
		if (stopped()) return;
		if (running) {
			rerun = true;
			return;
		}
		running = true;
		try {
			const loaded = await deps.store.load();
			if (stopped()) return;

			if (loaded.isErr()) {
				logger.error("[profiles] failed to load profiles", loaded.error.cause);
				scheduleRetry();
			} else {
				retryIndex = 0;
				retryIn = 0;
				deps.restore(loaded.value);

				if (deps.isDirty()) {
					const saved = await deps.store.save(deps.snapshot());
					if (stopped()) return;

					if (saved.isErr()) {
						logger.error(
							"[profiles] failed to save profiles",
							saved.error.cause,
						);
						scheduleRetry();
					} else {
						deps.markSynced();
						if (!deps.isDirty()) pending = false;
					}
				} else {
					pending = false;
				}
			}
		} finally {
			running = false;
		}

		if (rerun && !stopped()) {
			rerun = false;
			void run();
		}
	};

	const stop = () => {
		disposed = true;
		pending = false;
		rerun = false;
		retryIn = 0;
	};

	return {
		start() {
			if (stopped()) return;
			pending = true;
			void run();
		},

		tick(dt) {
			if (stopped()) return;
			if (deps.isDirty()) pending = true;

			if (retryIn > 0) {
				retryIn = Math.max(0, retryIn - dt * 1_000);
				if (retryIn > 0) return;
				pending = true;
			}

			if (!pending) return;
			if (running) {
				rerun = true;
				return;
			}
			pending = false;
			void run();
		},

		dispose: stop,
		[Symbol.dispose]: stop,
	};
}
