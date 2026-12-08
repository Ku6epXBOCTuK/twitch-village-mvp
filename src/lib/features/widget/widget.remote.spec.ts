import { describe, expect, it } from "vitest";
import type { viewersLoad, viewersSave } from "./widget.remote.js";

type TakesChannel<T extends unknown[]> = T extends [infer First]
	? "channel" extends keyof First
		? true
		: false
	: false;

type TakesRevision<T extends unknown[]> = T extends [infer First]
	? First extends { viewers: readonly (infer Record)[] }
		? "revision" extends keyof Record
			? true
			: false
		: false
	: false;

type TakesWriteId<T extends unknown[]> = T extends [infer First]
	? "writeId" extends keyof First
		? true
		: false
	: false;

describe("viewer remote contract", () => {
	it("does not expose a channel to the client", () => {
		const load: TakesChannel<Parameters<typeof viewersLoad>> = false;
		const save: TakesChannel<Parameters<typeof viewersSave>> = false;
		expect({ load, save }).toEqual({ load: false, save: false });
	});

	it("does not let the client choose a revision", () => {
		const save: TakesRevision<Parameters<typeof viewersSave>> = false;
		expect(save).toBe(false);
	});

	it("requires a write id on save", () => {
		const save: TakesWriteId<Parameters<typeof viewersSave>> = true;
		expect(save).toBe(true);
	});
});
