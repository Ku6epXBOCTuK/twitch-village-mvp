import type { WorkClipPlayback } from "#lib/domain/work.js";

export function frameAt(
	playback: WorkClipPlayback,
	elapsed: number,
	frameCount: number,
): number {
	const frame = Math.floor(elapsed * playback.fps);
	return playback.kind === "once"
		? Math.min(frame, frameCount - 1)
		: frame % frameCount;
}
