import * as v from "valibot";

export const workKindSchema = v.picklist([
	"mine",
	"plant",
	"chop",
	"fish",
	"cook",
]);

export type WorkKind = v.InferOutput<typeof workKindSchema>;

export const VIEWER_STATE_VERSION = 1;

export const viewerStateSchema = v.object({
	version: v.literal(VIEWER_STATE_VERSION),
	job: v.optional(workKindSchema),
});

export type ViewerState = v.InferOutput<typeof viewerStateSchema>;

const STATE_KEYS = Object.keys(
	viewerStateSchema.entries,
) as (keyof ViewerState)[];

export function viewerStateContentKey(state: ViewerState): string {
	return JSON.stringify(STATE_KEYS.map((key) => state[key]));
}

export function parseViewerState(raw: unknown): ViewerState | null {
	const result = v.safeParse(viewerStateSchema, raw);
	return result.success ? result.output : null;
}
