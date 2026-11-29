import type {
	Handle,
	HandleServerError,
	ServerInit,
} from "@sveltejs/kit/hooks";
import { logger } from "#lib/logger.ts";
import {
	createServerContext,
	type ServerContext,
} from "#lib/server/context.js";

const SLOW_REMOTE_MS = 1_000;

let context!: ServerContext;

export const init: ServerInit = () => {
	context = createServerContext();
};

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.viewersRepo = context.viewers();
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
