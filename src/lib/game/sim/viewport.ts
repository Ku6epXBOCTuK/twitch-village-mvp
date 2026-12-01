import { MAP_HEIGHT_PX, MAP_WIDTH_PX } from "./config.js";
import type { Size } from "./types.js";

export function mapScale(screen: Size): number {
	return Math.max(
		1,
		Math.ceil(
			Math.max(screen.width / MAP_WIDTH_PX, screen.height / MAP_HEIGHT_PX),
		),
	);
}
