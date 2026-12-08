import { type Failure, unauthorized } from "#lib/failure.js";
import { getRequestEvent } from "$app/server";

export function requireWriter(): Failure | undefined {
	return getRequestEvent().locals.canWriteViewers ? undefined : unauthorized();
}
