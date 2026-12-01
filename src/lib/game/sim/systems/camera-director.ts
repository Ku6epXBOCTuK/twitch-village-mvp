import { logger } from "#lib/logger.js";
import { ensureDirector } from "../interest/director.js";
import {
	clusterInterests,
	decide,
	type InterestView,
} from "../interest/model.js";
import type {
	ClockPort,
	SettingsPort,
	WorldPort,
} from "../../runtime/ports.js";
import type { SystemFactory } from "./types.js";

type CameraDirectorPort = WorldPort & ClockPort & SettingsPort;

export const createCameraDirectorSystem: SystemFactory<CameraDirectorPort> = (
	ctx,
) => {
	const cfg = ctx.settings.camera;

	return () => {
		const entity = ensureDirector(ctx);
		const now = ctx.clock.nowSec();
		const views: InterestView[] = [];
		for (const candidate of ctx.world.with("interest", "position", "scale")) {
			views.push({
				entity: candidate,
				interest: candidate.interest,
				position: candidate.position,
			});
		}

		const clusters = clusterInterests(views, now, cfg);
		const next = decide(entity.director, clusters, now, cfg);
		if (next !== entity.director) {
			logger.debug("[director] focus", {
				from: entity.director.focusKey,
				to: next.focusKey,
				generation: next.generation,
				points: clusters.map((cluster) => ({
					key: cluster.key,
					x: Math.round(cluster.center.x),
					y: Math.round(cluster.center.y),
					attention: Number(cluster.attention.toFixed(3)),
					novelty: Number(cluster.novelty.toFixed(3)),
				})),
			});
			ctx.world.update(entity, "director", next);
		}
	};
};
