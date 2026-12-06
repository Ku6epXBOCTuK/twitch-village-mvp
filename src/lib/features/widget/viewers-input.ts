import * as v from "valibot";
import { viewerDataInputSchema } from "#lib/domain/viewer-record.js";

export const viewersSaveInput = v.strictObject({
	viewers: v.array(viewerDataInputSchema),
});
