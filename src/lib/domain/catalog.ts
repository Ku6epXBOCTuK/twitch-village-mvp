export const RESOURCE_IDS = [
	"stamina",
	"raw_fish",
	"cooked_fish",
	"log",
	"bucket_of_water",
	"ore",
	"crop",
] as const;

export type ResourceId = (typeof RESOURCE_IDS)[number];

export const STAMINA_CAPACITY = 5;

export const ENTITY_BASE_SIZE = 32;

export const RESOURCE_CAPACITY: Partial<Record<ResourceId, number>> = {
	stamina: STAMINA_CAPACITY,
};

export interface ItemStack {
	readonly resource: ResourceId;
	readonly count: number;
}

export interface ResourceExchange {
	readonly consumes: readonly ItemStack[];
	readonly produces: readonly ItemStack[];
}

export const PLACE_KINDS = [
	"tree",
	"quarry",
	"bed",
	"fishing_spot",
	"well",
	"river",
	"campfire",
	"kitchen",
] as const;

export type PlaceKind = (typeof PLACE_KINDS)[number];

export interface PlaceInteract {
	readonly action: "idle";
	readonly duration: number;
}

export interface PlaceSpec extends ResourceExchange {
	readonly selection: "nearest" | "round-robin";
	readonly priority: number;
	readonly interact?: PlaceInteract;
}

export const WORK_FETCH_WATER_DURATION = 5;
export const WORK_CAMPFIRE_DURATION = 60;

export const PLACE_SPECS = {
	tree: {
		selection: "nearest",
		priority: 0,
		consumes: [{ resource: "stamina", count: 1 }],
		produces: [{ resource: "log", count: 1 }],
	},
	quarry: {
		selection: "round-robin",
		priority: 0,
		consumes: [{ resource: "stamina", count: 1 }],
		produces: [{ resource: "ore", count: 1 }],
	},
	bed: {
		selection: "round-robin",
		priority: 0,
		consumes: [
			{ resource: "stamina", count: 1 },
			{ resource: "bucket_of_water", count: 1 },
		],
		produces: [{ resource: "crop", count: 1 }],
	},
	fishing_spot: {
		selection: "round-robin",
		priority: 0,
		consumes: [{ resource: "stamina", count: 1 }],
		produces: [{ resource: "raw_fish", count: 1 }],
	},
	well: {
		selection: "round-robin",
		priority: 0,
		interact: { action: "idle", duration: WORK_FETCH_WATER_DURATION },
		consumes: [],
		produces: [{ resource: "bucket_of_water", count: 1 }],
	},
	river: {
		selection: "round-robin",
		priority: 1,
		interact: { action: "idle", duration: WORK_FETCH_WATER_DURATION },
		consumes: [],
		produces: [{ resource: "bucket_of_water", count: 1 }],
	},
	campfire: {
		selection: "round-robin",
		priority: 0,
		interact: { action: "idle", duration: WORK_CAMPFIRE_DURATION },
		consumes: [],
		produces: [{ resource: "stamina", count: STAMINA_CAPACITY }],
	},
	kitchen: {
		selection: "round-robin",
		priority: 0,
		consumes: [
			{ resource: "raw_fish", count: 1 },
			{ resource: "stamina", count: 1 },
		],
		produces: [{ resource: "cooked_fish", count: 1 }],
	},
} as const satisfies Record<PlaceKind, PlaceSpec>;

export interface WorkPhase<A extends string = string> {
	action: A;
	target: PlaceKind;
	duration: number;
	interest: number;
}

export interface WorkSpec<A extends string = string> {
	names: readonly string[];
	phases: readonly WorkPhase<A>[];
	nextPlace?: PlaceKind;
}

export type WorkCatalog<A extends string = string> = Record<
	string,
	WorkSpec<A>
>;
