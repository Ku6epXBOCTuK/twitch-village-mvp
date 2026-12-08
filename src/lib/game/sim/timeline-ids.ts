export const TIMELINE_IDS = ["focusViewer"] as const;

export type TimelineId = (typeof TIMELINE_IDS)[number];
