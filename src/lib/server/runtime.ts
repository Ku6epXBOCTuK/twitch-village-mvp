import { loadServerConfig, type ServerConfig } from "./config.js";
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

function sameConfig(a: ServerConfig | undefined, b: ServerConfig): boolean {
	return a?.dbPath === b.dbPath && a?.channel === b.channel;
}

export function getServerContext(config = loadServerConfig()): ServerContext {
	const holder = getHolder();
	if (holder.context && sameConfig(holder.config, config)) {
		return holder.context;
	}

	holder.context?.[Symbol.dispose]();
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
