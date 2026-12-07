export const RESOURCE_IDS = [
	"raw_fish",
	"cooked_fish",
	"log",
	"bucket_of_water",
] as const;

export type ResourceId = (typeof RESOURCE_IDS)[number];

export type WorkTargetKind =
	| "bed"
	| "quarry"
	| "tree"
	| "resource_source"
	| "rest_source"
	| "campfire"
	| "kitchen"
	| "fishing_spot";

export type WorkPointKind = "bed" | "quarry" | "fishing_spot";

export interface ItemStack {
	readonly resource: ResourceId;
	readonly count: number;
}

export interface InventoryEffect {
	readonly inputs?: readonly ItemStack[];
	readonly outputs?: readonly ItemStack[];
}

export interface StaminaEffect {
	readonly restore: "full";
}

export interface WorkPhase<A extends string = string> {
	action: A;
	target: WorkTargetKind;
	duration: number;
	inventoryEffect?: InventoryEffect;
	carryingEffect?: InventoryEffect;
	staminaEffect?: StaminaEffect;
}

export interface WorkSpec<A extends string = string> {
	name: string;
	aliases: readonly string[];
	phases: readonly WorkPhase<A>[];
	nextPoint?: WorkPointKind;
	staminaCost?: number;
}

export type WorkCatalog<A extends string = string> = Record<
	string,
	WorkSpec<A>
>;
