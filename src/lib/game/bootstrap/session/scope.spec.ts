import { describe, expect, test, vi } from "vitest";
import { createSessionScope } from "./scope.js";

describe("createSessionScope", () => {
	test("disposes in LIFO order", () => {
		const calls: string[] = [];
		const scope = createSessionScope();
		scope.defer(() => calls.push("a"));
		scope.defer(() => calls.push("b"));
		scope.defer(() => calls.push("c"));

		scope.dispose();

		expect(calls).toEqual(["c", "b", "a"]);
	});

	test("dispose is idempotent", () => {
		const cleanup = vi.fn();
		const scope = createSessionScope();
		scope.defer(cleanup);

		scope.dispose();
		scope.dispose();

		expect(cleanup).toHaveBeenCalledTimes(1);
	});

	test("move transfers ownership to idempotent cleanup", () => {
		const calls: string[] = [];
		const scope = createSessionScope();
		scope.defer(() => calls.push("a"));
		scope.defer(() => calls.push("b"));

		const dispose = scope.move();
		scope.dispose();
		expect(calls).toEqual([]);

		dispose();
		dispose();
		expect(calls).toEqual(["b", "a"]);
	});

	test("continues cleanup and throws first error", () => {
		const calls: string[] = [];
		const scope = createSessionScope();
		scope.defer(() => calls.push("a"));
		scope.defer(() => {
			throw new Error("boom");
		});
		scope.defer(() => calls.push("c"));

		expect(() => scope.dispose()).toThrow("boom");
		expect(calls).toEqual(["c", "a"]);
	});

	test("add disposes added value", () => {
		const dispose = vi.fn();
		const value = { [Symbol.dispose]: dispose };
		const scope = createSessionScope();

		expect(scope.add(value)).toBe(value);
		scope.dispose();

		expect(dispose).toHaveBeenCalledTimes(1);
	});

	test("defer after dispose throws in dev", () => {
		const scope = createSessionScope();
		scope.dispose();

		expect(() => scope.defer(() => {})).toThrow("SessionScope is not active");
	});
});
