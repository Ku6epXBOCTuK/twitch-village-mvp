import { ensureDirector } from "../interest/director.js";
import {
	clusterInterests,
	decide,
	type InterestView,
} from "../interest/model.js";
import type { SystemFactory } from "./types.js";

export const createCameraDirectorSystem: SystemFactory = (ctx) => {
	const cfg = ctx.settings.camera;

	return () => {
		const entity = ensureDirector(ctx);
		const now = ctx.now();
		const views: InterestView[] = [];
		for (const candidate of ctx.world.with("interest", "position", "scale")) {
			views.push({
				entity: candidate,
				interest: candidate.interest,
				position: candidate.position,
			});
		}

		const clusters = clusterInterests(views, now, cfg);
		const next = decide(entity.director, clusters, now, ctx.rng(), cfg);
		if (next !== entity.director) ctx.world.update(entity, "director", next);
	};
};
