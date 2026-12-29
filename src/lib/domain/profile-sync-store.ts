import type { ResultAsync } from "neverthrow";
import type { Failure } from "#lib/failure.js";
import type { PersistedState } from "./persisted-state.js";

export interface ProfileSyncStore {
	load(): ResultAsync<PersistedState, Failure>;
	flush(): ResultAsync<void, Failure>;
	hasPending(): boolean;
}
