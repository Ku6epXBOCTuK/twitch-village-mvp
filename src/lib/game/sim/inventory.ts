import type { ResourceId } from "./resources.js";

export interface ItemStack {
	readonly resource: ResourceId;
	readonly count: number;
}

export interface InventoryEffect {
	readonly inputs?: readonly ItemStack[];
	readonly outputs?: readonly ItemStack[];
}

export interface Inventory {
	items: Partial<Record<ResourceId, number>>;
}

export function createInventory(): Inventory {
	return { items: {} };
}

export function countItem(inventory: Inventory, resource: ResourceId): number {
	return inventory.items[resource] ?? 0;
}

export function addItem(
	inventory: Inventory,
	resource: ResourceId,
	count: number,
): void {
	if (!Number.isFinite(count) || count <= 0) return;
	inventory.items[resource] = countItem(inventory, resource) + count;
}

function isValidStack(stack: ItemStack): boolean {
	return Number.isFinite(stack.count) && stack.count > 0;
}

function totalByResource(
	stacks: readonly ItemStack[],
): Partial<Record<ResourceId, number>> {
	const totals: Partial<Record<ResourceId, number>> = {};
	for (const stack of stacks) {
		totals[stack.resource] = (totals[stack.resource] ?? 0) + stack.count;
	}
	return totals;
}

export function canApplyInventoryEffect(
	inventory: Inventory,
	effect: InventoryEffect,
): boolean {
	const inputs = effect.inputs ?? [];
	const outputs = effect.outputs ?? [];
	if (!inputs.every(isValidStack) || !outputs.every(isValidStack)) return false;
	const required = totalByResource(inputs);
	for (const resource of Object.keys(required) as ResourceId[]) {
		if (countItem(inventory, resource) < (required[resource] ?? 0)) {
			return false;
		}
	}
	return true;
}

export function applyInventoryEffect(
	inventory: Inventory,
	effect: InventoryEffect,
): boolean {
	if (!canApplyInventoryEffect(inventory, effect)) return false;
	for (const input of effect.inputs ?? []) {
		const remaining = countItem(inventory, input.resource) - input.count;
		if (remaining > 0) {
			inventory.items[input.resource] = remaining;
		} else {
			delete inventory.items[input.resource];
		}
	}
	for (const output of effect.outputs ?? []) {
		addItem(inventory, output.resource, output.count);
	}
	return true;
}
