import { error } from "@sveltejs/kit";
import { getRequestEvent } from "$app/server";

export function requireWriter(): void {
	if (!getRequestEvent().locals.canWriteViewers) {
		error(401, "Unauthorized");
	}
}
