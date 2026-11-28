import { type Result, ResultAsync } from "neverthrow";
import { type StorageError, type StoragePort, toStorageError } from "./port.js";

interface Flush {
	key: string;
	value: unknown;
	result: ResultAsync<void, StorageError>;
	settle: (result: Result<void, StorageError>) => void;
}

// NOTE: only the latest snapshot per key is kept; a failed write is settled for
// its caller alone and never stops the worker from draining later snapshots.
export abstract class QueuedStoragePort implements StoragePort {
	private readonly pending = new Map<string, Flush>();
	private running = false;

	load(key: string): ResultAsync<unknown, StorageError> {
		return ResultAsync.fromPromise(
			Promise.resolve().then(() => this.read(key)),
			toStorageError("load"),
		);
	}

	save(key: string, value: unknown): ResultAsync<void, StorageError> {
		const waiting = this.pending.get(key);
		if (waiting) {
			waiting.value = value;
			return waiting.result;
		}

		let settle!: (result: Result<void, StorageError>) => void;
		const result = new ResultAsync(
			new Promise<Result<void, StorageError>>((resolve) => {
				settle = resolve;
			}),
		);
		this.pending.set(key, { key, value, result, settle });
		queueMicrotask(() => {
			void this.drain();
		});
		return result;
	}

	private async drain(): Promise<void> {
		if (this.running) return;
		this.running = true;

		for (;;) {
			const next = this.pending.entries().next();
			if (next.done) break;
			const [key, job] = next.value;
			this.pending.delete(key);
			const outcome = await ResultAsync.fromPromise(
				Promise.resolve().then(() => this.write(key, job.value)),
				toStorageError("save"),
			);
			job.settle(outcome);
		}

		this.running = false;
	}

	protected abstract read(key: string): Promise<unknown>;
	protected abstract write(key: string, value: unknown): Promise<void>;
}
