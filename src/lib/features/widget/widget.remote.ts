import { requireWriter } from "#lib/server/require-writer.js";
import { command, getRequestEvent } from "$app/server";
import { viewersSaveInput } from "./viewers-input.js";

const getRepo = () => getRequestEvent().locals.viewersRepo;

export const viewersLoad = command(() => getRepo().load());

export const viewersSave = command(viewersSaveInput, ({ writeId, viewers }) => {
	requireWriter();
	return getRepo().upsert(viewers, writeId);
});
