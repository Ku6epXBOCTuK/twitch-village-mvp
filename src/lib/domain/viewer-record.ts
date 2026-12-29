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

export const viewerDataInputSchema = v.strictObject(viewerDataSchema.entries);

export type ViewerData = v.InferOutput<typeof viewerDataSchema>;

export type { ViewerState };

export function toViewerProfile(value: ViewerData): ViewerProfile {
	return v.parse(viewerProfileSchema, value);
}

export function viewerDataContentKey(record: ViewerData): string {
	return JSON.stringify([
		profileContentKey(record),
		record.state ? viewerStateContentKey(record.state) : null,
	]);
}

export function mergeViewerData(
	stored: ViewerData | undefined,
	incoming: ViewerData,
): ViewerData {
	if (incoming.state === undefined && stored?.state) {
		return { ...incoming, state: stored.state };
	}
	return incoming;
}

export function parseViewerData(raw: unknown): ViewerData | null {
	const result = v.safeParse(viewerDataSchema, raw);
	return result.success ? result.output : null;
}
