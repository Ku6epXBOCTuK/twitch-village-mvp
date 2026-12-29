import type { PersistedState } from "#lib/domain/persisted-state.js";
import type { ProfileSyncStore } from "#lib/domain/profile-sync-store.js";
import type { ViewerData } from "#lib/domain/viewer-record.js";
import type { Failure } from "#lib/failure.js";
import { isRetryable } from "#lib/failure.js";
import { logger } from "#lib/logger.js";

const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000] as const;
export const DEFAULT_PROFILE_FLUSH_INTERVAL_MS = 5 * 60 * 1000;

export interface ProfileSyncDeps {
	store: ProfileSyncStore;
	spawn: (viewers: readonly ViewerData[]) => void;
	onLoaded?: (state: PersistedState) => void;
	onFailure?: (failure: Failure) => void;
	snapshot?: () => void;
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
	let applied = false;
	let disposed = false;
	let stopped = false;
	let retryIndex = 0;
	let retryIn = 0;
	let flushCooldownMs = 0;
	const flushIntervalMs =
		deps.flushIntervalMs ?? DEFAULT_PROFILE_FLUSH_INTERVAL_MS;

	const scheduleRetry = () => {
		retryIn = RETRY_DELAYS_MS[
			Math.min(retryIndex, RETRY_DELAYS_MS.length - 1)
		] as number;
		retryIndex += 1;
		pending = false;
		rerun = false;
		loaded = false;
		applied = false;
	};

	const fail = (failure: Failure, message: string) => {
		logger.error(message, { code: failure.code });
		if (isRetryable(failure)) {
			scheduleRetry();
			return;
		}
		stopped = true;
		pending = false;
		rerun = false;
		retryIn = 0;
		deps.onFailure?.(failure);
	};

	const run = async (): Promise<void> => {
		if (disposed || stopped) return;
		if (running) {
			rerun = true;
			return;
		}
		running = true;
		try {
			const result = await deps.store.load();
			if (disposed || stopped) return;

			if (result.isErr()) {
				fail(result.error, "[profiles] failed to load profiles");
				return;
			}
			retryIndex = 0;
			retryIn = 0;
			if (!applied) {
				deps.spawn(result.value.viewers);
				applied = true;
				loaded = true;
				deps.onLoaded?.(result.value);
			}

			if (deps.store.hasPending()) {
				const saved = await deps.store.flush();
				if (disposed || stopped) return;

				if (saved.isErr()) {
					fail(saved.error, "[profiles] failed to save profiles");
					return;
				}
				flushCooldownMs = flushIntervalMs;
				if (!deps.store.hasPending()) pending = false;
			} else {
				pending = false;
			}
		} finally {
			running = false;
		}

		if (rerun && !disposed && !stopped) {
			rerun = false;
			void run();
		}
	};

	const stop = () => {
		const shouldFlush = !disposed && !stopped && deps.store.hasPending();
		disposed = true;
		pending = false;
		rerun = false;
		retryIn = 0;
		if (shouldFlush) {
			void deps.store.flush().mapErr((failure) =>
				logger.error("[profiles] failed to save profiles on dispose", {
					code: failure.code,
				}),
			);
		}
	};

	return {
		start() {
			if (disposed || stopped) return;
			pending = true;
			void run();
		},

		tick(dt) {
			if (disposed || stopped) return;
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
