import type { ViewerData, ViewerRecord } from "./viewer-record.js";

export interface ViewersRepo {
	load(): ViewerRecord[];
	get(userId: string): ViewerRecord | null;
	upsert(records: ViewerData[], writeId?: string): ViewerRecord[];
}
