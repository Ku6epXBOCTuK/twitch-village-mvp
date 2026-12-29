export const SEASONS = ["summer", "winter"] as const;

export type Season = (typeof SEASONS)[number];

export const DEFAULT_SEASON: Season = "summer";
