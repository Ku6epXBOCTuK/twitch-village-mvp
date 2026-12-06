import type { ServerConfig } from "./config.js";
import { createServerContext, type ServerContext } from "./context.js";

const KEY = Symbol.for("twitch-village-mvp/server-context");

interface ServerHolder {
	context?: ServerContext;
	config?: ServerConfig;
}

function getHolder(): ServerHolder {
	let holder = Reflect.get(globalThis, KEY) as ServerHolder | undefined;
	if (!holder) {
		holder = {};
		Reflect.set(globalThis, KEY, holder);
	}
	return holder;
}

function sameConfig(a: ServerConfig, b: ServerConfig): boolean {
	if (a.dbPath !== b.dbPath || a.channel !== b.channel) return false;
	if (a.writerAccess.mode !== b.writerAccess.mode) return false;
	if (a.writerAccess.mode === "token" && b.writerAccess.mode === "token") {
		return a.writerAccess.token === b.writerAccess.token;
	}
	return true;
}

export function initServerContext(config: ServerConfig): ServerContext {
	const holder = getHolder();
	if (holder.context && holder.config) {
		if (sameConfig(holder.config, config)) return holder.context;
		throw new Error(
			"Server context is already initialized with a different config. Close it before reinitializing.",
		);
	}
	holder.context = createServerContext(config);
	holder.config = config;
	return holder.context;
}

export function closeServerContext(): void {
	const holder = getHolder();
	if (!holder.context) return;
	holder.context[Symbol.dispose]();
	holder.context = undefined;
	holder.config = undefined;
}

const hot = import.meta.hot;
if (hot) {
	hot.on("vite:beforeFullReload", closeServerContext);
}
