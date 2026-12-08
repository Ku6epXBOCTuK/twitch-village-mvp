import type { ViewerTransport } from "./port.js";
import { ViewerStore } from "./viewer-store.js";

export type {
	ProfileSyncStore,
	StorageError,
	ViewerTransport,
} from "./port.js";
export { ViewerStore } from "./viewer-store.js";

export function createViewerStore(storage: ViewerTransport): ViewerStore {
	return new ViewerStore(storage);
}
