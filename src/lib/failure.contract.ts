import type { Result, ResultAsync } from "neverthrow";
import type { GameStateRepo } from "./domain/game-state-repo.js";
import type { PersistedState } from "./domain/persisted-state.js";
import type { ProfileSyncStore } from "./domain/profile-sync-store.js";
import type { Failure } from "./failure.js";
import type { GameStateTransport } from "./features/persistence/port.js";

type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
type Assert<T extends true> = T;

export type RepoLoad = Assert<
	Equal<ReturnType<GameStateRepo["load"]>, Result<PersistedState, Failure>>
>;
export type RepoSave = Assert<
	Equal<ReturnType<GameStateRepo["save"]>, Result<PersistedState, Failure>>
>;
export type StoreLoad = Assert<
	Equal<
		ReturnType<ProfileSyncStore["load"]>,
		ResultAsync<PersistedState, Failure>
	>
>;
export type StoreFlush = Assert<
	Equal<ReturnType<ProfileSyncStore["flush"]>, ResultAsync<void, Failure>>
>;
export type TransportLoad = Assert<
	Equal<
		ReturnType<GameStateTransport["load"]>,
		ResultAsync<PersistedState, Failure>
	>
>;
export type TransportSave = Assert<
	Equal<
		ReturnType<GameStateTransport["save"]>,
		ResultAsync<PersistedState, Failure>
	>
>;
