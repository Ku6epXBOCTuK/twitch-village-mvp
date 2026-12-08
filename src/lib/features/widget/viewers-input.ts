import * as v from "valibot";
import { viewerDataInputSchema } from "#lib/domain/viewer-record.js";

export const viewersSaveInput = v.strictObject({
	writeId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
	viewers: v.array(viewerDataInputSchema),
});
