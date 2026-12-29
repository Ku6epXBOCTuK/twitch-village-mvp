import {
	type Failure,
	type StorageOperation,
	storageInvalid,
	storageUnavailable,
	unauthorized,
} from "#lib/failure.js";

export function toFailure(
	response: Response,
	operation: StorageOperation,
): Failure {
	if (response.status === 400) return storageInvalid(operation);
	if (response.status === 401) return unauthorized();
	return storageUnavailable(operation);
}
