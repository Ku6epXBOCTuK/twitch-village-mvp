import type { ViewerProfile } from "#lib/domain/viewer.js";
import type { ProfilePort } from "../runtime/ports.js";

export function captureProfile(ctx: ProfilePort, viewer: ViewerProfile): void {
	if (viewer.bot) return;
	ctx.profiles.upsert([viewer]);
}
