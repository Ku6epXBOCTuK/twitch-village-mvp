import type { ViewerRoster } from "../viewer-roster.js";
import type { System } from "./types.js";

const CHECK_INTERVAL = 1;

export function createViewerTimeoutSystem(
	roster: Pick<ViewerRoster, "reapExpired">,
): System {
	let timer = 0;

	return (dt) => {
		timer -= dt;
		if (timer > 0) return;
		timer = CHECK_INTERVAL;
		roster.reapExpired();
	};
}
