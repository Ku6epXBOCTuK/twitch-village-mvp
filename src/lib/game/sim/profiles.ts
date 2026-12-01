import type { ViewerProfile } from "#lib/domain/viewer.js";
import type { ClockPort, ProfilePort } from "../runtime/ports.js";

export function captureProfile(
	ctx: ClockPort & ProfilePort,
	viewer: ViewerProfile,
): void {
	if (viewer.bot) return;
	ctx.profiles.upsert([{ ...viewer, updatedAt: ctx.clock.nowMs() }]);
}
