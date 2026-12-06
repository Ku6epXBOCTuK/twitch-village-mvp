import { resolve } from "node:path";
import type {
	Handle,
	HandleServerError,
	ServerInit,
} from "@sveltejs/kit/hooks";
import { assertAssets } from "#lib/assets/check.ts";
import { logger } from "#lib/logger.ts";
import { loadServerConfig } from "#lib/server/config.js";
import { initServerContext } from "#lib/server/runtime.js";
import { building, dev } from "$app/env";

const SLOW_REMOTE_MS = 1_000;

export const init: ServerInit = () => {
	if (!building)
		assertAssets(resolve(process.cwd(), dev ? "static" : "build-node/client"));
	initServerContext(loadServerConfig()).purgeStaleViewers();
};

export const handle: Handle = async ({ event, resolve }) => {
	const ctx = initServerContext(loadServerConfig());
	event.locals.viewersRepo = ctx.viewers();
	event.locals.channel = ctx.config.channel;
	if (!event.isRemoteRequest) return resolve(event);

	const started = performance.now();
	const response = await resolve(event);
	const duration = Math.round(performance.now() - started);

	if (duration >= SLOW_REMOTE_MS) {
		logger.warn(`[remote] slow call ${event.url.pathname}: ${duration}ms`);
	}

	return response;
};

export const handleError: HandleServerError = (input) => {
	if (input.kind === "app") return;

	logger.error(input.error, input.event);
};
