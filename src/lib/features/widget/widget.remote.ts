import { getViewersRepo } from "#lib/server/viewers/index.js";
import { command } from "$app/server";
import { viewersSaveInput } from "./viewers-input.js";

export const viewersLoad = command(() => getViewersRepo().load());

export const viewersSave = command(viewersSaveInput, ({ viewers }) => {
	getViewersRepo().upsert(viewers);
});
