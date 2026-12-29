import type { ResultAsync } from "neverthrow";
import type { PersistedState } from "#lib/domain/persisted-state.js";
import type { Failure } from "#lib/failure.js";

export type { ProfileSyncStore } from "#lib/domain/profile-sync-store.js";
export type { Failure } from "#lib/failure.js";

export interface GameStateTransport {
	load(): ResultAsync<PersistedState, Failure>;
	save(
		state: PersistedState,
		writeId: string,
	): ResultAsync<PersistedState, Failure>;
}
