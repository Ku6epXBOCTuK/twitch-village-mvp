import { command, getRequestEvent } from "$app/server";
import { viewersSaveInput } from "./viewers-input.js";

const getRepo = () => getRequestEvent().locals.viewersRepo;

export const viewersLoad = command(() => getRepo().load());

export const viewersSave = command(viewersSaveInput, ({ viewers }) => {
	getRepo().upsert(viewers);
});
