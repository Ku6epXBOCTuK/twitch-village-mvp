import { describe, expect, it } from "vitest";
import { PLACE_KINDS, PLACE_SPECS, RESOURCE_IDS } from "#lib/domain/catalog.js";
import { makeGameLevel } from "../testing.js";
import { interactionOf } from "./exchange.js";

describe("places and resources", () => {
	it("only references declared resources", () => {
		const declared = new Set<string>(RESOURCE_IDS);
		const references = PLACE_KINDS.flatMap((kind) => [
			...PLACE_SPECS[kind].consumes,
			...PLACE_SPECS[kind].produces,
		]);

		expect(references.length).toBeGreaterThan(0);
		expect(references.every((stack) => declared.has(stack.resource))).toBe(
			true,
		);
	});

	it("provides a producer for every consumed resource", () => {
		const producible = new Set(
			PLACE_KINDS.flatMap((kind) =>
				PLACE_SPECS[kind].produces.map((stack) => stack.resource),
			),
		);

		for (const kind of PLACE_KINDS) {
			for (const stack of PLACE_SPECS[kind].consumes) {
				expect(
					producible.has(stack.resource),
					`${kind}/${stack.resource}`,
				).toBe(true);
			}
		}
	});

	it("defines an interaction for every generated place", () => {
		for (const place of makeGameLevel().places) {
			expect(() => interactionOf(place), place.kind).not.toThrow();
		}
	});
});
