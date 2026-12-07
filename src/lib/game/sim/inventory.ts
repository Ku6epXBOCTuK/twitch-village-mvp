import {
	type ItemStack,
	RESOURCE_CAPACITY,
	RESOURCE_IDS,
	type ResourceExchange,
	type ResourceId,
} from "#lib/domain/catalog.js";

export type { ItemStack, ResourceExchange };

export type Inventory = Partial<Record<ResourceId, number>>;

export function createInventory(): Inventory {
	return {};
}

export function createWallet(): Inventory {
	const wallet = createInventory();
	for (const resource of RESOURCE_IDS) {
		const capacity = RESOURCE_CAPACITY[resource];
		if (capacity !== undefined) wallet[resource] = capacity;
	}
	return wallet;
}

export function countItem(inventory: Inventory, resource: ResourceId): number {
	return inventory[resource] ?? 0;
}

export function addItem(
	inventory: Inventory,
	resource: ResourceId,
	count: number,
): void {
	if (!Number.isFinite(count) || count <= 0) return;
	const capacity = RESOURCE_CAPACITY[resource];
	const total = countItem(inventory, resource) + count;
	inventory[resource] =
		capacity === undefined ? total : Math.min(total, capacity);
}

export function takeItem(
	inventory: Inventory,
	resource: ResourceId,
	count: number,
): boolean {
	if (!Number.isFinite(count) || count <= 0) return false;
	const remaining = countItem(inventory, resource) - count;
	if (remaining < 0) return false;
	if (remaining > 0) inventory[resource] = remaining;
	else delete inventory[resource];
	return true;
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

export function canPay(
	inventory: Inventory,
	exchange: ResourceExchange,
): boolean {
	if (
		!exchange.consumes.every(isValidStack) ||
		!exchange.produces.every(isValidStack)
	) {
		return false;
	}
	const required = totalByResource(exchange.consumes);
	for (const resource of RESOURCE_IDS) {
		if ((required[resource] ?? 0) > countItem(inventory, resource)) {
			return false;
		}
	}
	return true;
}

export function applyExchange(
	inventory: Inventory,
	exchange: ResourceExchange,
): boolean {
	if (!canPay(inventory, exchange)) return false;
	for (const stack of exchange.consumes) {
		takeItem(inventory, stack.resource, stack.count);
	}
	for (const stack of exchange.produces) {
		addItem(inventory, stack.resource, stack.count);
	}
	return true;
}
