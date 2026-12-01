import { VIEWER_LABEL_FONT_SIZE } from "../config.js";
import { physicalSizeOf } from "../geometry.js";
import type { TextPort, WorldPort } from "../../runtime/ports.js";
import type { Entity } from "../types.js";
import type { SystemFactory } from "./types.js";

type MeasurePort = WorldPort & TextPort;

export const createMeasureSystem: SystemFactory<MeasurePort> = (ctx) => {
	const viewers = ctx.world.with("viewer", "scale");
	const measured = new WeakMap<Entity, { user: string; scale: number }>();

	return () => {
		for (const entity of viewers) {
			const prev = measured.get(entity);
			if (
				prev &&
				prev.user === entity.viewer.user &&
				prev.scale === entity.scale
			) {
				continue;
			}

			const label = ctx.text.measure(
				entity.viewer.user,
				VIEWER_LABEL_FONT_SIZE,
			);
			const physical = physicalSizeOf(entity);
			entity.size = {
				width: Math.max(physical.width, label.width),
				height: physical.height,
			};
			measured.set(entity, { user: entity.viewer.user, scale: entity.scale });
		}
	};
};
