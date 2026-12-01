import type { ViewerRecord } from "#lib/domain/viewer-record.js";
import type { StoragePort } from "./port.js";
import { ViewerStore } from "./viewer-store.js";

export type {
	ProfileSyncStore,
	StorageError,
	StoragePort,
	StorageTransport,
} from "./port.js";
export { ViewerStore } from "./viewer-store.js";

export function createViewerStore(
	storage: StoragePort<ViewerRecord[]>,
): ViewerStore {
	return new ViewerStore(storage);
}
