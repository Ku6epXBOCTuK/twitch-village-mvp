import { describe, expect, it } from "vitest";
import type { ResourceExchange } from "./inventory.js";
import {
	addItem,
	applyExchange,
	canPay,
	countItem,
	createInventory,
	createWallet,
	takeItem,
} from "./inventory.js";

describe("inventory", () => {
	it("starts empty", () => {
		const inventory = createInventory();
		expect(countItem(inventory, "log")).toBe(0);
	});

	it("starts a wallet with capacity", () => {
		const wallet = createWallet();
		expect(countItem(wallet, "stamina")).toBe(5);
		expect(countItem(wallet, "raw_fish")).toBe(0);
	});

	it("accumulates items", () => {
		const inventory = createInventory();
		addItem(inventory, "log", 2);
		addItem(inventory, "log", 3);
		expect(countItem(inventory, "log")).toBe(5);
	});

	it("caps capacity-limited resources", () => {
		const wallet = createWallet();
		addItem(wallet, "stamina", 4);
		expect(countItem(wallet, "stamina")).toBe(5);
	});

	it("ignores non-positive and invalid counts", () => {
		const inventory = createInventory();
		addItem(inventory, "log", 0);
		addItem(inventory, "log", Number.NaN);
		addItem(inventory, "log", -1);
		expect(countItem(inventory, "log")).toBe(0);
	});

	it("removes items only when enough are present", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 2);
		expect(takeItem(inventory, "raw_fish", 3)).toBe(false);
		expect(takeItem(inventory, "raw_fish", 2)).toBe(true);
		expect(countItem(inventory, "raw_fish")).toBe(0);
	});
});

describe("resource exchange", () => {
	it("applies output-only exchange", () => {
		const inventory = createInventory();
		const exchange: ResourceExchange = {
			consumes: [],
			produces: [{ resource: "log", count: 2 }],
		};
		expect(applyExchange(inventory, exchange)).toBe(true);
		expect(countItem(inventory, "log")).toBe(2);
	});

	it("applies consume-produce exchange atomically", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 2);
		const exchange: ResourceExchange = {
			consumes: [{ resource: "raw_fish", count: 1 }],
			produces: [{ resource: "log", count: 1 }],
		};
		expect(applyExchange(inventory, exchange)).toBe(true);
		expect(countItem(inventory, "raw_fish")).toBe(1);
		expect(countItem(inventory, "log")).toBe(1);
	});

	it("rejects exchange when a resource is insufficient", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 1);
		const exchange: ResourceExchange = {
			consumes: [{ resource: "raw_fish", count: 2 }],
			produces: [{ resource: "log", count: 1 }],
		};
		expect(canPay(inventory, exchange)).toBe(false);
		expect(applyExchange(inventory, exchange)).toBe(false);
		expect(countItem(inventory, "raw_fish")).toBe(1);
		expect(countItem(inventory, "log")).toBe(0);
	});

	it("rejects invalid stack counts without mutation", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 1);
		const exchange: ResourceExchange = {
			consumes: [{ resource: "raw_fish", count: 1 }],
			produces: [{ resource: "log", count: 0 }],
		};
		expect(applyExchange(inventory, exchange)).toBe(false);
		expect(countItem(inventory, "raw_fish")).toBe(1);
	});

	it("accounts for duplicate consume stacks of the same resource", () => {
		const inventory = createInventory();
		addItem(inventory, "raw_fish", 1);
		const exchange: ResourceExchange = {
			consumes: [
				{ resource: "raw_fish", count: 1 },
				{ resource: "raw_fish", count: 1 },
			],
			produces: [{ resource: "log", count: 1 }],
		};
		expect(canPay(inventory, exchange)).toBe(false);
		expect(applyExchange(inventory, exchange)).toBe(false);
		expect(countItem(inventory, "raw_fish")).toBe(1);
	});
});
