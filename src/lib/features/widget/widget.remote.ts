import { command, getRequestEvent } from "$app/server";
import { requireWriter } from "#lib/server/require-writer.js";
import { viewersSaveInput } from "./viewers-input.js";

const getRepo = () => getRequestEvent().locals.viewersRepo;

export const viewersLoad = command(() => getRepo().load());

export const viewersSave = command(viewersSaveInput, ({ viewers }) => {
	requireWriter();
	getRepo().upsert(viewers);
});
