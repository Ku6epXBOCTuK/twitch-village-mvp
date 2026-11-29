import {
	parseViewerRecords,
	upsertViewerRecords,
	type ViewerRecord,
} from "#lib/domain/viewer-record.js";
import { LocalStorageAdapter } from "./local-storage-adapter.js";
import type { StoragePort, StorageTransport } from "./port.js";
import { ViewerStore } from "./viewer-store.js";

export type { StoragePort, StorageTransport } from "./port.js";
export { ViewerStore } from "./viewer-store.js";

export function createViewerStore(
	channel?: string,
	transport?: StorageTransport<ViewerRecord[]>,
): ViewerStore {
	const storage: StoragePort<ViewerRecord[]> =
		channel && transport
			? transport(channel)
			: new LocalStorageAdapter(parseViewerRecords, upsertViewerRecords);
	return new ViewerStore(storage);
}
