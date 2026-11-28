import * as v from "valibot";
import {
	type ViewerRecord,
	viewerRecordInputSchema,
} from "#lib/domain/viewer-record.js";
import { viewers } from "#lib/server/viewers/index.js";
import { command } from "$app/server";

const channelField = v.pipe(v.string(), v.minLength(1), v.maxLength(64));

export const viewersLoad = command(
	v.object({ channel: channelField }),
	({ channel }): ViewerRecord[] => viewers.load(channel),
);

export const viewersSave = command(
	v.object({
		channel: channelField,
		viewers: v.array(viewerRecordInputSchema),
	}),
	({ channel, viewers: entries }) => {
		viewers.upsert(channel, entries);
	},
);
