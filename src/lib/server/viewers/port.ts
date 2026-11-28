import type { ViewerRecord } from "#lib/domain/viewer-record.js";

export interface ViewersRepo {
	load(): ViewerRecord[];
	get(userId: string): ViewerRecord | null;
	upsert(records: ViewerRecord[]): void;
}
