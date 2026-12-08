import { toHttpError } from "#lib/server/failure-http.js";
import { requireWriter } from "#lib/server/require-writer.js";
import { command, getRequestEvent } from "$app/server";
import { viewersSaveInput } from "./viewers-input.js";

const getRepo = () => getRequestEvent().locals.viewersRepo;

export const viewersLoad = command(async () => {
	const result = getRepo().load();
	if (result.isErr()) throw toHttpError(result.error);
	return result.value;
});

export const viewersSave = command(viewersSaveInput, ({ writeId, viewers }) => {
	const denial = requireWriter();
	if (denial) throw toHttpError(denial);
	const result = getRepo().upsert(viewers, writeId);
	if (result.isErr()) throw toHttpError(result.error);
	return result.value;
});
