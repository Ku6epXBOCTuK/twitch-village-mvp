export type LogLevel = "debug" | "info" | "warn" | "error" | "silent";

export type LogSink = (line: string) => void;

export type LogValue =
	| string
	| number
	| boolean
	| null
	| undefined
	| readonly LogValue[]
	| LogContext;

export interface LogContext {
	readonly [key: string]: LogValue;
}

export interface Logger {
	debug(scope: string, context?: LogContext): void;
	info(scope: string, context?: LogContext): void;
	warn(scope: string, context?: LogContext): void;
	error(scope: string, context?: LogContext): void;
}

const LEVEL_WEIGHT: Record<LogLevel, number> = {
	debug: 10,
	info: 20,
	warn: 30,
	error: 40,
	silent: 100,
};

const MAX_DEPTH = 4;
const MAX_KEYS = 32;
const MAX_ITEMS = 32;

export function parseLevel(raw: string | undefined): LogLevel | null {
	if (!raw) return null;
	const normalized = raw.trim().toLowerCase();
	return normalized in LEVEL_WEIGHT ? (normalized as LogLevel) : null;
}

export function resolveLevel(
	isDev: boolean,
	isServer: boolean,
	raw: string | undefined,
): LogLevel {
	const fromEnv = parseLevel(raw);
	if (fromEnv) return fromEnv;
	if (isDev) return "warn";
	return isServer ? "info" : "error";
}

function isPlain(value: unknown): value is Record<string, unknown> {
	if (typeof value !== "object" || value === null) return false;
	const proto = Object.getPrototypeOf(value);
	return proto === Object.prototype || proto === null;
}

function typeName(value: unknown): string {
	if (value === null) return "null";
	if (Array.isArray(value)) return "Array";
	const tag = Object.prototype.toString.call(value);
	return tag.slice(8, -1) || typeof value;
}

function sanitizeValue(value: unknown, depth: number): LogValue | undefined {
	if (depth >= MAX_DEPTH) return "[deep]";
	if (typeof value === "string") return value;
	if (typeof value === "number") return value;
	if (typeof value === "boolean") return value;
	if (value === null) return null;
	if (value === undefined) return undefined;
	if (Array.isArray(value)) {
		return value
			.slice(0, MAX_ITEMS)
			.map((item) => sanitizeValue(item, depth + 1));
	}
	if (isPlain(value)) return sanitizeContext(value, depth);
	return `[${typeName(value)}]`;
}

export function sanitizeContext(value: unknown, depth = 0): LogContext {
	if (!isPlain(value)) return {};
	const clean: Record<string, LogValue> = {};
	for (const key of Object.keys(value).slice(0, MAX_KEYS)) {
		const item = sanitizeValue(Reflect.get(value, key), depth + 1);
		if (item !== undefined) clean[key] = item;
	}
	return clean;
}

export function describeError(
	error: unknown,
	verbose = import.meta.env.DEV,
): LogContext {
	const detail: Record<string, LogValue> = { type: typeName(error) };
	if (error instanceof Error) {
		detail.name = error.name;
		if (verbose) {
			detail.message = error.message;
			detail.stack = error.stack;
		}
	} else if (
		typeof error === "string" ||
		typeof error === "number" ||
		typeof error === "boolean"
	) {
		detail.value = error;
	}
	return detail;
}

export function formatLine(
	level: Exclude<LogLevel, "silent">,
	scope: string,
	context?: LogContext,
): string {
	const parts = [new Date().toISOString(), level.toUpperCase(), scope];
	if (context !== undefined)
		parts.push(JSON.stringify(sanitizeContext(context)));
	return parts.join(" ");
}

function readEnv(name: string): string | undefined {
	return typeof process !== "undefined" ? process.env[name] : undefined;
}

const threshold =
	LEVEL_WEIGHT[
		resolveLevel(
			import.meta.env.DEV,
			import.meta.env.SSR,
			import.meta.env.VITE_LOG_LEVEL ?? readEnv("LOG_LEVEL"),
		)
	];

export function createLogger(sinks: readonly LogSink[] = []): Logger {
	const emit = (
		level: Exclude<LogLevel, "silent">,
		scope: string,
		context: LogContext | undefined,
	): void => {
		if (LEVEL_WEIGHT[level] < threshold) return;
		const line = formatLine(level, scope, context);
		if (sinks.length > 0) for (const sink of sinks) sink(line);
		if ((import.meta.env.SSR && !import.meta.env.DEV) || sinks.length === 0) {
			console[level](line);
		}
	};
	return {
		debug: (scope, context) => emit("debug", scope, context),
		info: (scope, context) => emit("info", scope, context),
		warn: (scope, context) => emit("warn", scope, context),
		error: (scope, context) => emit("error", scope, context),
	};
}

export const logger = createLogger();
