import { error } from "@sveltejs/kit";
import { expect, test } from "vitest";
import type { FailureCode } from "#lib/failure.js";
import { toFailure } from "./remote-failure.js";

const http = (status: number, code: FailureCode): unknown => {
	try {
		error(status, "http failure", { code });
	} catch (cause) {
		return cause;
	}
	throw new Error("unreachable");
};

test("classifies a remote storage failure", () => {
	expect(toFailure(http(503, "storage.unavailable"), "save")).toEqual({
		code: "storage.unavailable",
		operation: "save",
	});
});

test("keeps an authorization refusal non-retryable", () => {
	expect(toFailure(http(401, "auth.unauthorized"), "load")).toEqual({
		code: "auth.unauthorized",
	});
});

test("classifies a validation refusal", () => {
	expect(toFailure(http(400, "storage.invalid"), "save")).toEqual({
		code: "storage.invalid",
		operation: "save",
	});
});

test("rethrows a failure that is not an HTTP error", () => {
	const boom = new Error("boom");
	expect(() => toFailure(boom, "load")).toThrow(boom);
});
