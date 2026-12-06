import * as v from "valibot";
import {
	profileContentKey,
	type ViewerProfile,
	viewerProfileSchema,
} from "./viewer.js";
import {
	type ViewerState,
	viewerStateContentKey,
	viewerStateSchema,
} from "./viewer-state.js";

export const viewerDataSchema = v.object({
	...viewerProfileSchema.entries,
	state: v.optional(viewerStateSchema),
});

export const viewerRecordSchema = v.object({
	...viewerDataSchema.entries,
	revision: v.number(),
});

export const viewerDataInputSchema = v.strictObject(viewerDataSchema.entries);

export type ViewerData = v.InferOutput<typeof viewerDataSchema>;
export type ViewerRecord = v.InferOutput<typeof viewerRecordSchema>;

export type { ViewerState };

export function toViewerProfile(
	value: ViewerProfile | ViewerRecord,
): ViewerProfile {
	return v.parse(viewerProfileSchema, value);
}

export function viewerRecordContentKey(record: ViewerData): string {
	return JSON.stringify([
		profileContentKey(record),
		record.state ? viewerStateContentKey(record.state) : null,
	]);
}

export function shouldReplace(
	prev: ViewerRecord | undefined,
	next: ViewerRecord,
): boolean {
	return !prev || next.revision >= prev.revision;
}

export function mergeViewerRecord(
	prev: ViewerRecord | undefined,
	incoming: ViewerRecord,
): ViewerRecord {
	if (prev && !shouldReplace(prev, incoming)) return prev;
	if (incoming.state === undefined && prev?.state) {
		return { ...incoming, state: prev.state };
	}
	return incoming;
}

export function upsertViewerRecords(
	stored: readonly ViewerRecord[],
	incoming: readonly ViewerRecord[],
): ViewerRecord[] {
	const records = new Map(stored.map((record) => [record.userId, record]));
	for (const record of incoming) {
		if (shouldReplace(records.get(record.userId), record)) {
			records.set(record.userId, record);
		}
	}
	return [...records.values()];
}

export function parseViewerData(raw: unknown): ViewerData | null {
	const result = v.safeParse(viewerDataSchema, raw);
	return result.success ? result.output : null;
}

export function parseViewerRecord(raw: unknown): ViewerRecord | null {
	const result = v.safeParse(viewerRecordSchema, raw);
	return result.success ? result.output : null;
}

export function parseViewerRecords(raw: unknown): ViewerRecord[] {
	if (!Array.isArray(raw)) return [];
	return raw.flatMap((entry) => {
		const record = parseViewerRecord(entry);
		return record ? [record] : [];
	});
}
