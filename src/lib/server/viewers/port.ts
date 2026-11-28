import type { ViewerRecord } from "#lib/domain/viewer-record.js";

export interface ViewersRepo {
	load(channel: string): ViewerRecord[];
	get(channel: string, userId: string): ViewerRecord | null;
	upsert(channel: string, records: ViewerRecord[]): void;
}
