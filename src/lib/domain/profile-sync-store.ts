import type { ResultAsync } from "neverthrow";
import type { Failure } from "#lib/failure.js";
import type { ViewerRecord } from "./viewer-record.js";

export interface ProfileSyncStore {
	load(): ResultAsync<ViewerRecord[], Failure>;
	flush(): ResultAsync<void, Failure>;
	hasPending(): boolean;
}
