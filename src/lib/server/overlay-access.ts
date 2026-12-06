import { createHmac, timingSafeEqual } from "node:crypto";
import type { WriterAccess } from "./config.js";

export const OVERLAY_SESSION_COOKIE = "tv_overlay_session";

const SESSION_MESSAGE = "twitch-village-mvp:overlay-writer:v1";

export interface WriterRequest {
	readonly cookie: string | undefined;
	readonly token: string | null | undefined;
	readonly isRemote: boolean;
	readonly routeId: string | null;
	readonly protocol: string;
}

export type WriterDecision =
	| { readonly kind: "authorized" }
	| { readonly kind: "unauthorized" }
	| { readonly kind: "invalid-token" }
	| {
			readonly kind: "exchange";
			readonly cookieValue: string;
			readonly secure: boolean;
	  };

function equal(
	provided: string | null | undefined,
	expected: string | undefined,
): boolean {
	if (!provided || !expected) return false;
	const left = Buffer.from(provided);
	const right = Buffer.from(expected);
	return left.length === right.length && timingSafeEqual(left, right);
}

export function verifySecret(
	provided: string | null | undefined,
	expected: string | undefined,
): boolean {
	return equal(provided, expected);
}

export function sessionValue(token: string): string {
	return createHmac("sha256", token).update(SESSION_MESSAGE).digest("hex");
}

export function hasWriterSession(
	access: WriterAccess,
	cookie: string | undefined,
): boolean {
	if (access.mode === "local") return true;
	return equal(cookie, sessionValue(access.token));
}

export function decideWriterSession(
	access: WriterAccess,
	request: WriterRequest,
): WriterDecision {
	if (access.mode === "local") return { kind: "authorized" };

	const current: WriterDecision = hasWriterSession(access, request.cookie)
		? { kind: "authorized" }
		: { kind: "unauthorized" };

	if (request.isRemote || !request.token || request.routeId !== "/") {
		return current;
	}

	if (!verifySecret(request.token, access.token)) {
		return { kind: "invalid-token" };
	}

	return {
		kind: "exchange",
		cookieValue: sessionValue(access.token),
		secure: request.protocol === "https:",
	};
}
