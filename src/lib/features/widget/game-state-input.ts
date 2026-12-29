import * as v from "valibot";
import { persistedStateInputSchema } from "#lib/domain/persisted-state.js";

export const gameStateSaveInput = v.strictObject({
	...persistedStateInputSchema.entries,
	writeId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
});
