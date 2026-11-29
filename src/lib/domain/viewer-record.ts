import * as v from "valibot";
import { type ViewerProfile, viewerProfileSchema } from "./viewer.js";

export const viewerRecordSchema = v.object({
	...viewerProfileSchema.entries,
	updatedAt: v.number(),
});

export const viewerRecordInputSchema = v.strictObject(
	viewerRecordSchema.entries,
);

export type ViewerRecord = v.InferOutput<typeof viewerRecordSchema>;

export function toViewerProfile(
	value: ViewerProfile | ViewerRecord,
): ViewerProfile {
	return v.parse(viewerProfileSchema, value);
}

export function shouldReplace(
	prev: ViewerRecord | undefined,
	next: ViewerRecord,
): boolean {
	return !prev || next.updatedAt >= prev.updatedAt;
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

export function parseViewerRecords(raw: unknown): ViewerRecord[] {
	if (!Array.isArray(raw)) return [];
	return raw.flatMap((entry) => {
		const result = v.safeParse(viewerRecordSchema, entry);
		return result.success ? [result.output] : [];
	});
}
