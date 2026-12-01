import type { ResultAsync } from "neverthrow";
import type { ViewerRecord } from "./viewer-record.js";

export interface StorageError {
	operation: "load" | "save";
	cause: unknown;
}

export interface ProfileSyncStore {
	load(): ResultAsync<ViewerRecord[], StorageError>;
	flush(): ResultAsync<void, StorageError>;
	hasPending(): boolean;
}
