import * as v from "valibot";
import { viewerRecordInputSchema } from "#lib/domain/viewer-record.js";

export const viewersSaveInput = v.strictObject({
	viewers: v.array(viewerRecordInputSchema),
});
