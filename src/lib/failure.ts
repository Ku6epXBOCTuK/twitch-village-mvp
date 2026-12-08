import { assertNever } from "./invariant.js";

export type StorageOperation = "load" | "save";

export type Failure =
	| {
			readonly code: "storage.unavailable";
			readonly operation: StorageOperation;
	  }
	| { readonly code: "storage.invalid"; readonly operation: StorageOperation }
	| { readonly code: "auth.unauthorized" }
	| { readonly code: "auth.invalid-token" }
	| { readonly code: "route.not-found" }
	| { readonly code: "internal.unexpected" };

export type FailureCode = Failure["code"];

export function storageUnavailable(operation: StorageOperation): Failure {
	return { code: "storage.unavailable", operation };
}

export function storageInvalid(operation: StorageOperation): Failure {
	return { code: "storage.invalid", operation };
}

export function unauthorized(): Failure {
	return { code: "auth.unauthorized" };
}

export function isRetryable(failure: Failure): boolean {
	switch (failure.code) {
		case "storage.unavailable":
			return true;
		case "storage.invalid":
		case "auth.unauthorized":
		case "auth.invalid-token":
		case "route.not-found":
		case "internal.unexpected":
			return false;
		default:
			return assertNever(failure);
	}
}
