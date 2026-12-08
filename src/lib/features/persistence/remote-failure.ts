import { isHttpError } from "@sveltejs/kit";
import {
	type Failure,
	type StorageOperation,
	storageInvalid,
} from "#lib/failure.js";
import { assertNever } from "#lib/invariant.js";

export function toFailure(
	cause: unknown,
	operation: StorageOperation,
): Failure {
	if (!isHttpError(cause)) throw cause;
	if (cause.status === 400) return storageInvalid(operation);
	switch (cause.body.code) {
		case "storage.unavailable":
		case "storage.invalid":
			return { code: cause.body.code, operation };
		case "auth.unauthorized":
			return { code: cause.body.code };
		case "auth.invalid-token":
		case "route.not-found":
		case "internal.unexpected":
			throw cause;
		default:
			return assertNever(cause.body.code);
	}
}
