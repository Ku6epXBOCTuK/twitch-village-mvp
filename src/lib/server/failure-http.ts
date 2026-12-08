import { error } from "@sveltejs/kit";
import type { Failure } from "#lib/failure.js";
import { assertNever } from "#lib/invariant.js";

export function toHttpError(failure: Failure): never {
	switch (failure.code) {
		case "storage.unavailable":
			return error(503, "Storage unavailable", {
				code: failure.code,
				operation: failure.operation,
			});
		case "storage.invalid":
			return error(400, "Invalid profile data", {
				code: failure.code,
				operation: failure.operation,
			});
		case "auth.unauthorized":
			return error(401, "Unauthorized", { code: failure.code });
		case "auth.invalid-token":
			return error(401, "Invalid overlay token", { code: failure.code });
		case "route.not-found":
			return error(404, "Not found", { code: failure.code });
		case "internal.unexpected":
			return error(500, "Internal error", { code: failure.code });
		default:
			return assertNever(failure);
	}
}
