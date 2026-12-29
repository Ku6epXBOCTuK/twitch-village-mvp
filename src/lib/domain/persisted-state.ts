import * as v from "valibot";
import { DEFAULT_SEASON, SEASONS } from "./season.js";
import {
	viewerDataContentKey,
	viewerDataInputSchema,
	viewerDataSchema,
} from "./viewer-record.js";

export const PERSISTED_STATE_VERSION = 1;

export const seasonStateSchema = v.object({
	current: v.picklist(SEASONS),
});

export type SeasonState = v.InferOutput<typeof seasonStateSchema>;

export const persistedStateSchema = v.object({
	version: v.literal(PERSISTED_STATE_VERSION),
	season: seasonStateSchema,
	viewers: v.array(viewerDataSchema),
});

export const persistedStateInputSchema = v.strictObject({
	...persistedStateSchema.entries,
	viewers: v.array(viewerDataInputSchema),
});

export type PersistedState = v.InferOutput<typeof persistedStateSchema>;

export function defaultPersistedState(): PersistedState {
	return {
		version: PERSISTED_STATE_VERSION,
		season: { current: DEFAULT_SEASON },
		viewers: [],
	};
}

export function parsePersistedState(raw: unknown): PersistedState | null {
	const result = v.safeParse(persistedStateSchema, raw);
	return result.success ? result.output : null;
}

export function persistedStateContentKey(state: PersistedState): string {
	return JSON.stringify([
		state.version,
		state.season.current,
		state.viewers.map(viewerDataContentKey).sort(),
	]);
}
