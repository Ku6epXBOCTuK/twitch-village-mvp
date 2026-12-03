export const RESOURCE_IDS = ["wood", "raw_fish"] as const;

export type ResourceId = (typeof RESOURCE_IDS)[number];
