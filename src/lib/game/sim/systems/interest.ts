import { logger } from "#lib/logger.js";
import { currentWorkInterest } from "../interest/signals.js";
import type {
	ClockPort,
	SettingsPort,
	WorldPort,
} from "../../runtime/ports.js";
import type { SystemFactory } from "./types.js";

type InterestPort = WorldPort & ClockPort & SettingsPort;

export const createInterestSystem: SystemFactory<InterestPort> = (ctx) => {
	const chatTau = ctx.settings.camera.chatTau;

	return (dt) => {
		const now = ctx.clock.nowSec();
		const decay = Math.exp(-Math.max(0, dt) / chatTau);

		for (const entity of ctx.world.with("worker")) {
			const desired = currentWorkInterest(entity, now);
			if (!desired || !entity.position) {
				if (entity.interest) {
					logger.debug("[interest] drop", {
						group: entity.interest.group,
						x: entity.position?.x,
						y: entity.position?.y,
					});
					ctx.world.removeComponent(entity, "interest");
				}
				continue;
			}

			const current = entity.interest;
			if (!current || current.group !== desired.group) {
				logger.debug("[interest] add", {
					group: desired.group,
					x: entity.position.x,
					y: entity.position.y,
					since: desired.since,
				});
				ctx.world.update(entity, "interest", desired);
				continue;
			}
			current.reactions *= decay;
		}
	};
};
