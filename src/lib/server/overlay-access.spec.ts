import { describe, expect, it } from "vitest";
import type { WriterAccess } from "./config.js";
import {
	decideWriterSession,
	hasWriterSession,
	OVERLAY_SESSION_COOKIE,
	sessionValue,
	verifySecret,
	type WriterRequest,
} from "./overlay-access.js";

const token = "long-random-secret";
const protectedAccess: WriterAccess = { mode: "token", token };
const localAccess: WriterAccess = { mode: "local" };
const cookie = sessionValue(token);

const request = (overrides: Partial<WriterRequest> = {}): WriterRequest => ({
	cookie: undefined,
	token: undefined,
	isRemote: false,
	routeId: "/",
	protocol: "https:",
	...overrides,
});

describe("overlay writer access", () => {
	it("uses a cookie name that never holds the raw token", () => {
		expect(OVERLAY_SESSION_COOKIE).toBe("tv_overlay_session");
		expect(cookie).not.toContain(token);
	});

	it("compares secrets in constant time", () => {
		expect(verifySecret(token, token)).toBe(true);
		expect(verifySecret("other", token)).toBe(false);
		expect(verifySecret(undefined, token)).toBe(false);
		expect(verifySecret("", token)).toBe(false);
		expect(verifySecret("longer-than-expected", token)).toBe(false);
	});

	it("allows every local request", () => {
		expect(decideWriterSession(localAccess, request())).toEqual({
			kind: "authorized",
		});
		expect(
			decideWriterSession(localAccess, request({ isRemote: true, token: "x" })),
		).toEqual({ kind: "authorized" });
	});

	it("accepts a matching writer cookie on remote and page requests", () => {
		expect(hasWriterSession(protectedAccess, cookie)).toBe(true);
		expect(
			decideWriterSession(protectedAccess, request({ cookie, isRemote: true })),
		).toEqual({ kind: "authorized" });
		expect(decideWriterSession(protectedAccess, request({ cookie }))).toEqual({
			kind: "authorized",
		});
	});

	it("rejects a missing or wrong writer cookie", () => {
		expect(hasWriterSession(protectedAccess, undefined)).toBe(false);
		expect(hasWriterSession(protectedAccess, "not-a-digest")).toBe(false);
		expect(decideWriterSession(protectedAccess, request())).toEqual({
			kind: "unauthorized",
		});
	});

	it("exchanges a valid page token for a secure cookie", () => {
		expect(decideWriterSession(protectedAccess, request({ token }))).toEqual({
			kind: "exchange",
			cookieValue: cookie,
			secure: true,
		});
	});

	it("does not mark the cookie secure on http", () => {
		expect(
			decideWriterSession(
				protectedAccess,
				request({ token, protocol: "http:" }),
			),
		).toMatchObject({ kind: "exchange", secure: false });
	});

	it("refuses an invalid token", () => {
		expect(
			decideWriterSession(protectedAccess, request({ token: "wrong" })),
		).toEqual({ kind: "invalid-token" });
	});

	it("ignores URL tokens outside the overlay route", () => {
		expect(
			decideWriterSession(
				protectedAccess,
				request({ token, routeId: "/frames" }),
			),
		).toEqual({ kind: "unauthorized" });
	});

	it("never uses a URL token from a remote request", () => {
		expect(
			decideWriterSession(protectedAccess, request({ token, isRemote: true })),
		).toEqual({ kind: "unauthorized" });
	});
});
