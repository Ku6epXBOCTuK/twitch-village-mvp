export const RESOURCE_IDS = [
	"raw_fish",
	"cooked_fish",
	"log",
	"bucket_of_water",
] as const;

export type ResourceId = (typeof RESOURCE_IDS)[number];
