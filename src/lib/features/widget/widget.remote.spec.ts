import { describe, expect, it } from "vitest";
import type { viewersLoad, viewersSave } from "./widget.remote.js";

type TakesChannel<T extends unknown[]> = T extends [infer First]
	? "channel" extends keyof First
		? true
		: false
	: false;

describe("viewer remote contract", () => {
	it("does not expose a channel to the client", () => {
		const load: TakesChannel<Parameters<typeof viewersLoad>> = false;
		const save: TakesChannel<Parameters<typeof viewersSave>> = false;
		expect({ load, save }).toEqual({ load: false, save: false });
	});
});
