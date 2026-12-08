import { describe, expect, it, vi } from "vitest";
import { createLogger } from "#lib/logger.js";
import { reportServerError, type ServerErrorInput } from "./error-report.js";

const TOKEN = "TOP_SECRET_TOKEN";
const COOKIE = "TOP_SECRET_COOKIE";

function capture() {
	const lines: string[] = [];
	return { lines, log: createLogger([(line) => lines.push(line)]) };
}

function fakeInput(
	kind: ServerErrorInput["kind"],
	error: unknown,
	cookieGet = vi.fn(() => COOKIE),
) {
	const event = {
		route: { id: "/" },
		request: { method: "GET" },
		url: new URL(`https://overlay.example/?token=${TOKEN}`),
		cookies: { get: cookieGet },
		locals: { canWriteViewers: true },
	};
	return { input: { kind, error, event }, cookieGet };
}

describe("reportServerError", () => {
	it("logs only the closed context of an unexpected error", () => {
		const { lines, log } = capture();
		const { input, cookieGet } = fakeInput(
			"unknown",
			new Error(`failed at https://overlay.example/?token=${TOKEN}`),
		);
		reportServerError(input, log, false);
		const line = lines.join(" ");
		expect(line).toContain("ERROR [server] unexpected error");
		expect(line).toContain('"kind":"unknown"');
		expect(line).toContain('"status":500');
		expect(line).toContain('"routeId":"/"');
		expect(line).toContain('"method":"GET"');
		expect(line).toContain('"fingerprint":');
		expect(line).not.toContain(TOKEN);
		expect(line).not.toContain(COOKIE);
		expect(line).not.toContain('"url"');
		expect(line).not.toContain('"cookies"');
		expect(line).not.toContain('"headers"');
		expect(line).not.toContain('"locals"');
		expect(line).not.toContain('"message"');
		expect(cookieGet).not.toHaveBeenCalled();
	});

	it("ignores app errors and validation issues", () => {
		const { lines, log } = capture();
		const app = fakeInput("app", new Error("ignored"));
		reportServerError(app.input, log, false);
		expect(lines).toHaveLength(0);

		const { input } = fakeInput("validation", {
			status: 400,
			message: "Bad Request",
		});
		const withIssues = {
			...input,
			issues: [{ message: "SECRET_ISSUE", path: ["token"] }],
		};
		reportServerError(withIssues, log, false);
		expect(lines.join(" ")).toContain('"status":400');
		expect(lines.join(" ")).not.toContain("SECRET_ISSUE");
	});

	it("uses a safe fallback for an unknown route and method", () => {
		const { lines, log } = capture();
		const { input } = fakeInput("framework", {
			status: 404,
			message: "Not Found",
		});
		reportServerError(
			{
				...input,
				event: { route: { id: null }, request: { method: "SECRET_METHOD" } },
			},
			log,
			false,
		);
		expect(lines.join(" ")).toContain('"routeId":"<unmatched>"');
		expect(lines.join(" ")).toContain('"method":"OTHER"');
		expect(lines.join(" ")).not.toContain("SECRET_METHOD");
	});

	it("keeps error text only in verbose mode", () => {
		const { lines, log } = capture();
		const { input } = fakeInput("unknown", new Error("detailed failure"));
		reportServerError(input, log, true);
		expect(lines.join(" ")).toContain("detailed failure");
	});
});
