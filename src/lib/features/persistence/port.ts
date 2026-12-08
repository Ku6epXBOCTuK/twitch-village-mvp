import type { ResultAsync } from "neverthrow";
import type { ViewerData, ViewerRecord } from "#lib/domain/viewer-record.js";
import type { Failure } from "#lib/failure.js";

export type { ProfileSyncStore } from "#lib/domain/profile-sync-store.js";
export type { Failure } from "#lib/failure.js";

export interface ViewerTransport {
	load(): ResultAsync<ViewerRecord[], Failure>;
	save(
		viewers: readonly ViewerData[],
		writeId: string,
	): ResultAsync<ViewerRecord[], Failure>;
}
