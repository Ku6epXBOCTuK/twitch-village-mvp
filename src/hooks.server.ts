import { resolve } from "node:path";
import { redirect } from "@sveltejs/kit";
import type {
	Handle,
	HandleServerError,
	ServerInit,
} from "@sveltejs/kit/hooks";
import { assertAssets } from "#lib/assets/check.ts";
import { logger } from "#lib/logger.ts";
import { loadServerConfig } from "#lib/server/config.js";
import { reportServerError } from "#lib/server/error-report.js";
import { toHttpError } from "#lib/server/failure-http.js";
import {
	decideWriterSession,
	OVERLAY_SESSION_COOKIE,
} from "#lib/server/overlay-access.js";
import { initServerContext } from "#lib/server/runtime.js";
import { building, dev } from "$app/env";

const SLOW_REMOTE_MS = 1_000;

export const init: ServerInit = () => {
	if (!building)
		assertAssets(resolve(process.cwd(), dev ? "static" : "build-node/client"));
	const context = initServerContext(loadServerConfig());
	context.purgeStaleViewers();
	if (!building) context.chat.connect();
};

export const handle: Handle = async ({ event, resolve }) => {
	const config = loadServerConfig();
	const ctx = initServerContext(config);
	event.locals.viewersRepo = ctx.viewers();
	event.locals.channel = config.channel;
	event.locals.chatEvents = ctx.chat;

	const decision = decideWriterSession(config.writerAccess, {
		cookie: event.cookies.get(OVERLAY_SESSION_COOKIE),
		token: event.isRemoteRequest
			? undefined
			: event.url.searchParams.get("token"),
		isRemote: event.isRemoteRequest,
		routeId: event.route.id,
		protocol: event.url.protocol,
	});

	if (decision.kind === "invalid-token") {
		throw toHttpError({ code: "auth.invalid-token" });
	}

	if (decision.kind === "exchange") {
		event.cookies.set(OVERLAY_SESSION_COOKIE, decision.cookieValue, {
			httpOnly: true,
			sameSite: "strict",
			secure: decision.secure,
			path: "/",
		});
		event.locals.canWriteViewers = true;
		const url = new URL(event.url);
		url.searchParams.delete("token");
		redirect(307, `${url.pathname}${url.search}`);
	}

	event.locals.canWriteViewers = decision.kind === "authorized";
	if (!event.isRemoteRequest) return resolve(event);

	const started = performance.now();
	const response = await resolve(event);
	const duration = Math.round(performance.now() - started);

	if (duration >= SLOW_REMOTE_MS) {
		logger.warn("[remote] slow call", {
			routeId: event.route.id,
			durationMs: duration,
		});
	}

	return response;
};

export const handleError: HandleServerError = (input) => {
	reportServerError(input, logger, import.meta.env.DEV);
	return { code: "internal.unexpected" };
};
