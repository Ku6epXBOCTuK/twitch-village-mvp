import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import { withRetry } from "#lib/features/remote/retry.js";
import {
	viewersLoad,
	viewersSave,
} from "#lib/features/widget/widget.remote.js";
import { QueuedStoragePort } from "./queued-port.js";

const VIEWERS_KEY = "viewers";

export class RemoteStorageAdapter extends QueuedStoragePort<ViewerRecord[]> {
	constructor(private readonly channel: string) {
		super();
	}

	protected async read(key: string): Promise<ViewerRecord[]> {
		this.assertKey(key);
		return await viewersLoad({ channel: this.channel });
	}

	protected async write(key: string, value: ViewerRecord[]): Promise<void> {
		this.assertKey(key);
		await withRetry(() =>
			viewersSave({
				channel: this.channel,
				viewers: value,
			}),
		);
	}

	private assertKey(key: string): void {
		if (key !== VIEWERS_KEY) throw new Error(`[storage] unknown key: ${key}`);
	}
}
