import { createServerContext, type ServerContext } from "./context.js";
import { resolveDbPath } from "./db.js";

const KEY = Symbol.for("twitch-village-mvp/server-context");

interface ServerHolder {
	context?: ServerContext;
	path?: string;
}

function getHolder(): ServerHolder {
	let holder = Reflect.get(globalThis, KEY) as ServerHolder | undefined;
	if (!holder) {
		holder = {};
		Reflect.set(globalThis, KEY, holder);
	}
	return holder;
}

export function getServerContext(): ServerContext {
	const holder = getHolder();
	const path = resolveDbPath();
	if (holder.context && holder.path === path) return holder.context;

	holder.context?.[Symbol.dispose]();
	holder.context = createServerContext();
	holder.path = path;
	return holder.context;
}

export function closeServerContext(): void {
	const holder = getHolder();
	if (!holder.context) return;
	holder.context[Symbol.dispose]();
	holder.context = undefined;
	holder.path = undefined;
}

const hot = import.meta.hot;
if (hot) {
	hot.on("vite:beforeFullReload", closeServerContext);
}
