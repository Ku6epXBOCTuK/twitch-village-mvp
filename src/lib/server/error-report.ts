import { createHash } from "node:crypto";
import { describeError, type Logger, type LogValue } from "#lib/logger.js";

export interface ServerErrorEvent {
	readonly route: { readonly id: string | null };
	readonly request: { readonly method: string };
}

export interface ServerErrorInput {
	readonly kind: "app" | "framework" | "validation" | "unknown";
	readonly error: unknown;
	readonly event: ServerErrorEvent;
}

const METHODS = new Set([
	"GET",
	"POST",
	"PUT",
	"PATCH",
	"DELETE",
	"HEAD",
	"OPTIONS",
	"TRACE",
	"CONNECT",
]);

function statusOf(error: unknown): number {
	if (typeof error !== "object" || error === null) return 500;
	const status = Reflect.get(error, "status");
	return typeof status === "number" ? status : 500;
}

function codeOf(error: unknown): string | undefined {
	if (typeof error !== "object" || error === null) return undefined;
	const body = Reflect.get(error, "body");
	if (typeof body !== "object" || body === null) return undefined;
	const code = Reflect.get(body, "code");
	return typeof code === "string" ? code : undefined;
}

function fingerprintOf(error: unknown): string | undefined {
	const text =
		error instanceof Error
			? error.message
			: typeof error === "string"
				? error
				: undefined;
	if (!text) return undefined;
	return createHash("sha256").update(text).digest("hex").slice(0, 12);
}

export function reportServerError(
	input: ServerErrorInput,
	log: Logger,
	verbose = false,
): void {
	switch (input.kind) {
		case "app":
			return;
		case "framework":
		case "validation":
		case "unknown":
			break;
		default: {
			const neverKind: never = input.kind;
			return neverKind;
		}
	}

	const method = input.event.request.method;
	const context: Record<string, LogValue> = {
		kind: input.kind,
		status: statusOf(input.error),
		routeId: input.event.route.id ?? "<unmatched>",
		method: METHODS.has(method) ? method : "OTHER",
		...describeError(input.error, verbose),
	};
	const code = codeOf(input.error);
	if (code) context.code = code;
	const fingerprint = fingerprintOf(input.error);
	if (fingerprint) context.fingerprint = fingerprint;
	log.error("[server] unexpected error", context);
}
