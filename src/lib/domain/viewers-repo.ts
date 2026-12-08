import type { Result } from "neverthrow";
import type { Failure } from "#lib/failure.js";
import type { ViewerData, ViewerRecord } from "./viewer-record.js";

export interface ViewersRepo {
	load(): Result<ViewerRecord[], Failure>;
	get(userId: string): Result<ViewerRecord | null, Failure>;
	upsert(
		records: ViewerData[],
		writeId?: string,
	): Result<ViewerRecord[], Failure>;
}
