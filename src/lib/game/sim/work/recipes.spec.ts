import { describe, expect, it } from "vitest";
import { WORK_KINDS, workCatalog } from "#lib/domain/work.js";
import type { InventoryEffect, ItemStack } from "../inventory.js";
import { createDefaultResourceSources } from "../level.js";
import { RESOURCE_IDS, type ResourceId } from "../resources.js";
import { makeEntity, makeGameLevel, makeGameRuntime } from "../testing.js";
import type { WorkPhase } from "../types.js";
import { resolveAcquisition } from "./acquisition.js";

type StackSource = "inputs" | "outputs";

function stacks(
	effect: InventoryEffect | undefined,
	key: StackSource,
): readonly ItemStack[] {
	return effect?.[key] ?? [];
}

function phases() {
	return WORK_KINDS.flatMap((kind) =>
		workCatalog[kind].phases.map((phase) => ({ kind, phase })),
	);
}

function recipeInputs(phase: WorkPhase) {
	return [
		...stacks(phase.inventoryEffect, "inputs"),
		...stacks(phase.carryingEffect, "inputs"),
	];
}

function obtainableResources(
	ctx: ReturnType<typeof makeGameRuntime>,
	entity: ReturnType<typeof makeEntity>,
): Set<ResourceId> {
	const available = new Set<ResourceId>(
		RESOURCE_IDS.filter(
			(resource) => resolveAcquisition(ctx, entity, resource) !== undefined,
		),
	);
	let expanded = true;
	while (expanded) {
		expanded = false;
		for (const { phase } of phases()) {
			const outputs = stacks(phase.inventoryEffect, "outputs");
			if (outputs.length === 0) continue;
			if (
				!recipeInputs(phase).every((input) => available.has(input.resource))
			) {
				continue;
			}
			for (const output of outputs) {
				if (!available.has(output.resource)) {
					available.add(output.resource);
					expanded = true;
				}
			}
		}
	}
	return available;
}

describe("job recipes and resources", () => {
	it("declares every resource referenced by recipes and sources", () => {
		const declared = new Set<string>(RESOURCE_IDS);
		const references = [
			...phases().flatMap(({ phase }) => [
				...stacks(phase.inventoryEffect, "inputs"),
				...stacks(phase.inventoryEffect, "outputs"),
				...stacks(phase.carryingEffect, "inputs"),
				...stacks(phase.carryingEffect, "outputs"),
			]),
			...createDefaultResourceSources().flatMap((source) => source.yields),
		];

		expect(references.length).toBeGreaterThan(0);
		expect(references.every((stack) => declared.has(stack.resource))).toBe(
			true,
		);
	});

	it("makes every declared resource obtainable", () => {
		const entity = makeEntity();
		const ctx = makeGameRuntime([entity], { level: makeGameLevel() });

		expect([...obtainableResources(ctx, entity)].sort()).toEqual(
			[...RESOURCE_IDS].sort(),
		);
	});

	it("gives every recipe access to all of its inputs", () => {
		const entity = makeEntity();
		const ctx = makeGameRuntime([entity], { level: makeGameLevel() });
		const available = obtainableResources(ctx, entity);

		for (const { kind, phase } of phases()) {
			const missing = recipeInputs(phase)
				.map((input) => input.resource)
				.filter((resource) => !available.has(resource));
			expect(missing, `${kind}/${phase.action}`).toEqual([]);
		}
	});
});
