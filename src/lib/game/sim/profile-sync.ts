import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { ProfileSyncStore } from "#lib/domain/profile-sync-store.js";
import { logger } from "#lib/logger.js";

const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000] as const;
export const DEFAULT_PROFILE_FLUSH_INTERVAL_MS = 5 * 60 * 1000;

export interface ProfileSyncDeps {
	store: ProfileSyncStore;
	spawn: (records: readonly ViewerRecord[]) => void;
	onLoaded?: (records: readonly ViewerRecord[]) => void;
	snapshot?: () => void;
	signal?: AbortSignal;
	flushIntervalMs?: number;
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
	let loaded = false;
	let disposed = false;
	let retryIndex = 0;
	let retryIn = 0;
	let flushCooldownMs = 0;
	const flushIntervalMs =
		deps.flushIntervalMs ?? DEFAULT_PROFILE_FLUSH_INTERVAL_MS;

	const stopped = () => disposed || deps.signal?.aborted === true;

	const scheduleRetry = () => {
		retryIn = RETRY_DELAYS_MS[
			Math.min(retryIndex, RETRY_DELAYS_MS.length - 1)
		] as number;
		retryIndex += 1;
		pending = false;
		rerun = false;
		loaded = false;
	};

	const run = async (): Promise<void> => {
		if (stopped()) return;
		if (running) {
			rerun = true;
			return;
		}
		running = true;
		try {
			const result = await deps.store.load();
			if (stopped()) return;

			if (result.isErr()) {
				logger.error("[profiles] failed to load profiles", result.error.cause);
				scheduleRetry();
			} else {
				retryIndex = 0;
				retryIn = 0;
				deps.spawn(result.value);
				loaded = true;
				deps.onLoaded?.(result.value);

				if (deps.store.hasPending()) {
					const saved = await deps.store.flush();
					if (stopped()) return;

					if (saved.isErr()) {
						logger.error(
							"[profiles] failed to save profiles",
							saved.error.cause,
						);
						scheduleRetry();
					} else {
						flushCooldownMs = flushIntervalMs;
						if (!deps.store.hasPending()) pending = false;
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
		const shouldFlush = !stopped() && loaded && deps.store.hasPending();
		disposed = true;
		pending = false;
		rerun = false;
		retryIn = 0;
		if (shouldFlush) void deps.store.flush();
	};

	return {
		start() {
			if (stopped()) return;
			pending = true;
			void run();
		},

		tick(dt) {
			if (stopped()) return;
			if (loaded) deps.snapshot?.();
			if (deps.store.hasPending()) pending = true;

			if (retryIn > 0) {
				retryIn = Math.max(0, retryIn - dt * 1_000);
				if (retryIn > 0) return;
				pending = true;
			}

			if (flushCooldownMs > 0) {
				flushCooldownMs = Math.max(0, flushCooldownMs - dt * 1000);
				if (flushCooldownMs > 0) return;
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
