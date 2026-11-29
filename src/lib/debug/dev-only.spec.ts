import { afterEach, describe, expect, it, vi } from "vitest";

describe("dev-only routes", () => {
	afterEach(() => {
		vi.doUnmock("$app/env");
		vi.resetModules();
	});

	it("rejects the route in a production build", async () => {
		vi.doMock("$app/env", () => ({ dev: false }));
		const { devOnlyLoad } = await import("./dev-only.js");

		expect(() => devOnlyLoad()).toThrow();
	});

	it("allows the route in development", async () => {
		vi.doMock("$app/env", () => ({ dev: true }));
		const { devOnlyLoad } = await import("./dev-only.js");

		expect(() => devOnlyLoad()).not.toThrow();
	});
});
