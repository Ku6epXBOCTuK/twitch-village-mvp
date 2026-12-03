import { describe, expect, it } from "vitest";
import {
	addItem,
	applyInventoryEffect,
	canApplyInventoryEffect,
	countItem,
	createInventory,
	type InventoryEffect,
} from "./inventory.js";

describe("inventory", () => {
	it("starts empty", () => {
		const inventory = createInventory();
		expect(countItem(inventory, "log")).toBe(0);
	});

	it("accumulates items", () => {
		const inventory = createInventory();
		addItem(inventory, "log", 2);
		addItem(inventory, "log", 3);
		expect(inventory.items).toEqual({ log: 5 });
	});

	it("ignores non-positive and invalid counts", () => {
		const inventory = createInventory();
		addItem(inventory, "log", 0);
		addItem(inventory, "log", Number.NaN);
		addItem(inventory, "log", -1);
		expect(inventory.items).toEqual({});
	});
});

describe("inventory effects", () => {
	it("applies output-only effect", () => {
		const inventory = createInventory();
		const applied = applyInventoryEffect(inventory, {
			outputs: [{ resource: "log", count: 2 }],
		});

		expect(applied).toBe(true);
		expect(inventory.items).toEqual({ log: 2 });
	});

	it("applies input-output transformation atomically", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 2);

		const applied = applyInventoryEffect(inventory, {
			inputs: [{ resource: "raw_fish", count: 1 }],
			outputs: [{ resource: "log", count: 1 }],
		});

		expect(applied).toBe(true);
		expect(inventory.items).toEqual({ raw_fish: 1, log: 1 });
	});

	it("rejects effect when inputs are insufficient", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 1);

		const effect = {
			inputs: [{ resource: "raw_fish", count: 2 }],
			outputs: [{ resource: "log", count: 1 }],
		} satisfies InventoryEffect;

		expect(canApplyInventoryEffect(inventory, effect)).toBe(false);
		expect(applyInventoryEffect(inventory, effect)).toBe(false);
		expect(inventory.items).toEqual({ raw_fish: 1 });
	});

	it("rejects invalid stack counts without mutation", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 1);

		const effect = {
			inputs: [{ resource: "raw_fish", count: 1 }],
			outputs: [{ resource: "log", count: 0 }],
		} satisfies InventoryEffect;

		expect(applyInventoryEffect(inventory, effect)).toBe(false);
		expect(inventory.items).toEqual({ raw_fish: 1 });
	});

	it("accounts for duplicate input stacks of the same resource", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 1);

		const effect = {
			inputs: [
				{ resource: "raw_fish", count: 1 },
				{ resource: "raw_fish", count: 1 },
			],
			outputs: [{ resource: "log", count: 1 }],
		} satisfies InventoryEffect;

		expect(canApplyInventoryEffect(inventory, effect)).toBe(false);
		expect(applyInventoryEffect(inventory, effect)).toBe(false);
		expect(inventory.items).toEqual({ raw_fish: 1 });
	});
});
