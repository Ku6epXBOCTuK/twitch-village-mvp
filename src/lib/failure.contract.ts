import type { Result, ResultAsync } from "neverthrow";
import type { ProfileSyncStore } from "./domain/profile-sync-store.js";
import type { ViewerRecord } from "./domain/viewer-record.js";
import type { ViewersRepo } from "./domain/viewers-repo.js";
import type { Failure } from "./failure.js";
import type { ViewerTransport } from "./features/persistence/port.js";

type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
type Assert<T extends true> = T;

export type RepoLoad = Assert<
	Equal<ReturnType<ViewersRepo["load"]>, Result<ViewerRecord[], Failure>>
>;
export type RepoGet = Assert<
	Equal<ReturnType<ViewersRepo["get"]>, Result<ViewerRecord | null, Failure>>
>;
export type RepoUpsert = Assert<
	Equal<ReturnType<ViewersRepo["upsert"]>, Result<ViewerRecord[], Failure>>
>;
export type StoreLoad = Assert<
	Equal<
		ReturnType<ProfileSyncStore["load"]>,
		ResultAsync<ViewerRecord[], Failure>
	>
>;
export type StoreFlush = Assert<
	Equal<ReturnType<ProfileSyncStore["flush"]>, ResultAsync<void, Failure>>
>;
export type TransportLoad = Assert<
	Equal<
		ReturnType<ViewerTransport["load"]>,
		ResultAsync<ViewerRecord[], Failure>
	>
>;
export type TransportSave = Assert<
	Equal<
		ReturnType<ViewerTransport["save"]>,
		ResultAsync<ViewerRecord[], Failure>
	>
>;
