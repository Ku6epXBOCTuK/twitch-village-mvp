import { describe, expect, it, vi } from "vitest";
import {
	createLogger,
	describeError,
	formatLine,
	parseLevel,
	resolveLevel,
	sanitizeContext,
} from "./logger.js";

describe("parseLevel", () => {
	it("parses known levels case-insensitively", () => {
		expect(parseLevel("DEBUG")).toBe("debug");
		expect(parseLevel(" info ")).toBe("info");
		expect(parseLevel("silent")).toBe("silent");
	});

	it("returns null for unknown or missing values", () => {
		expect(parseLevel(undefined)).toBeNull();
		expect(parseLevel("")).toBeNull();
		expect(parseLevel("verbose")).toBeNull();
	});
});

describe("resolveLevel", () => {
	it("prefers an explicit level in dev", () => {
		expect(resolveLevel(true, true, "debug")).toBe("debug");
		expect(resolveLevel(true, false, "warn")).toBe("warn");
	});

	it("defaults to warn in dev", () => {
		expect(resolveLevel(true, true, undefined)).toBe("warn");
		expect(resolveLevel(true, false, undefined)).toBe("warn");
	});

	it("prefers LOG_LEVEL when set in prod", () => {
		expect(resolveLevel(false, true, "warn")).toBe("warn");
		expect(resolveLevel(false, false, "warn")).toBe("warn");
	});

	it("defaults to info on the server and error in the browser", () => {
		expect(resolveLevel(false, true, undefined)).toBe("info");
		expect(resolveLevel(false, false, undefined)).toBe("error");
	});
});

describe("formatLine", () => {
	it("formats a timestamped level line", () => {
		expect(formatLine("info", "[game] hello")).toMatch(
			/^\d{4}-\d{2}-\d{2}T\S+ INFO \[game\] hello$/,
		);
	});

	it("serializes structured context", () => {
		expect(formatLine("error", "[game] failed", { a: 1 })).toContain('{"a":1}');
	});

	it("does not serialize class instances into context", () => {
		const context = sanitizeContext({
			url: new URL("https://example.com/?token=SECRET"),
		});
		const line = formatLine("error", "[server] failed", context);
		expect(line).not.toContain("SECRET");
		expect(line).toContain("[URL]");
	});

	it("labels request-shaped data without query or cookie values", () => {
		const event = {
			url: new URL("https://example.com/?token=SECRET"),
			cookies: { get: () => "SECRET_COOKIE" },
			request: new Request("https://example.com/?token=SECRET"),
		};
		const line = formatLine("error", "[server] failed", sanitizeContext(event));
		expect(line).not.toContain("SECRET");
		expect(line).toContain("[URL]");
		expect(line).toContain("[Function]");
	});
});

describe("sanitizeContext", () => {
	it("keeps plain data and labels other objects", () => {
		expect(
			sanitizeContext({
				nested: { count: 2, tags: ["a", "b"] },
				request: new Request("https://example.com/"),
			}),
		).toEqual({
			nested: { count: 2, tags: ["a", "b"] },
			request: "[Request]",
		});
	});
});

describe("describeError", () => {
	it("omits error text without verbose mode", () => {
		const detail = describeError(new Error("boom at ?token=SECRET"), false);
		expect(detail).toEqual({ type: "Error", name: "Error" });
	});

	it("includes error text in verbose mode", () => {
		const detail = describeError(new Error("boom"), true);
		expect(detail.message).toBe("boom");
		expect(detail.stack).toContain("boom");
	});

	it("labels unknown values without their contents", () => {
		expect(describeError({ token: "SECRET" }, true)).toEqual({
			type: "Object",
		});
	});
});

describe("logger", () => {
	it("writes formatted lines to registered sinks", () => {
		const sink = vi.fn();
		const log = createLogger([sink]);
		log.warn("payload", { count: 42 });
		expect(sink).toHaveBeenCalledOnce();
		expect(sink).toHaveBeenCalledWith(expect.stringContaining("WARN payload"));
		expect(sink).toHaveBeenCalledWith(expect.stringContaining('{"count":42}'));
	});
});
