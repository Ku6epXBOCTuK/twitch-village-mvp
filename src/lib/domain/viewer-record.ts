import * as v from "valibot";
import {
	profileContentKey,
	type ViewerProfile,
	viewerProfileSchema,
} from "./viewer.js";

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

export function mergeRecord(
	prev: ViewerRecord | undefined,
	next: ViewerProfile,
	now: number,
): ViewerRecord {
	if (prev && profileContentKey(prev) === profileContentKey(next)) return prev;
	return { ...next, updatedAt: now };
}

export function parseViewerRecords(raw: unknown): ViewerRecord[] {
	if (!Array.isArray(raw)) return [];
	return raw.flatMap((entry) => {
		const result = v.safeParse(viewerRecordSchema, entry);
		return result.success ? [result.output] : [];
	});
}
