import { currentWorkInterest } from "../interest/signals.js";
import type { SystemFactory } from "./types.js";

export const createInterestSystem: SystemFactory = (ctx) => {
	const chatTau = ctx.settings.camera.chatTau;

	return (dt) => {
		const now = ctx.now();
		const decay = Math.exp(-Math.max(0, dt) / chatTau);

		for (const entity of ctx.world.with("worker")) {
			const desired = currentWorkInterest(entity, now);
			if (!desired || !entity.position) {
				if (entity.interest) ctx.world.removeComponent(entity, "interest");
				continue;
			}

			const current = entity.interest;
			if (!current || current.group !== desired.group) {
				ctx.world.update(entity, "interest", desired);
				continue;
			}
			current.reactions *= decay;
		}
	};
};
