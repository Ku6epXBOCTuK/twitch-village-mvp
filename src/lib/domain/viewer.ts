import * as v from "valibot";

export const VIEWER_TIMEOUT_MS = 12 * 60 * 60 * 1000;

export const viewerIdentitySchema = v.object({
	userId: v.pipe(v.string(), v.minLength(1)),
	user: v.string(),
	login: v.string(),
});

export type ViewerIdentity = v.InferOutput<typeof viewerIdentitySchema>;

export const viewerProfileSchema = v.object({
	...viewerIdentitySchema.entries,
	lastSeen: v.number(),
	bot: v.optional(v.boolean()),
});

export type ViewerProfile = v.InferOutput<typeof viewerProfileSchema>;

export const chatMessageSchema = v.object({
	...viewerIdentitySchema.entries,
	channel: v.string(),
	text: v.string(),
	isMod: v.boolean(),
});

export type ChatMessage = v.InferOutput<typeof chatMessageSchema>;

const PROFILE_KEYS = Object.keys(
	viewerProfileSchema.entries,
) as (keyof ViewerProfile)[];

export function profileContentKey(profile: ViewerProfile): string {
	return JSON.stringify(PROFILE_KEYS.map((key) => profile[key]));
}

export function parseViewerProfile(raw: unknown): ViewerProfile | null {
	const result = v.safeParse(viewerProfileSchema, raw);
	return result.success ? result.output : null;
}

export function toViewerIdentity(value: ViewerIdentity): ViewerIdentity {
	return v.parse(viewerIdentitySchema, value);
}
