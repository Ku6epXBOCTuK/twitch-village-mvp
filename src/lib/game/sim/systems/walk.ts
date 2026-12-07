import {
	CAMPFIRE_WANDER_FREE_RADIUS,
	CAMPFIRE_WANDER_INNER_RADIUS,
	CAMPFIRE_WANDER_OUTER_RADIUS,
	CAMPFIRE_WANDER_RETURN_RADIUS,
	MAP_HEIGHT_PX,
	MAP_WIDTH_PX,
	WALK_EDGE_MARGIN,
	WALK_MAX_SPEED,
	WALK_MAX_TURN_TIME,
	WALK_MIN_SPEED,
	WALK_MIN_TURN_TIME,
} from "../config.js";
import type { LevelPort, RngPort, WorldPort } from "../context.js";
import { placeProducing } from "../places.js";
import type { SystemFactory } from "./types.js";

type WalkPort = WorldPort & RngPort & LevelPort;

export const createWalkSystem: SystemFactory<WalkPort> = (ctx) => {
	const walkers = ctx.world.with("walker", "position", "size");

	return (dt) => {
		for (const entity of walkers) {
			if (entity.worker?.state === "working") continue;

			if (entity.walker.target) {
				const target = entity.walker.target;
				const dx = target.x - entity.position.x;
				const dy = target.y - entity.position.y;
				const distance = Math.hypot(dx, dy);
				const step = entity.walker.speed * dt;
				if (!entity.worker) entity.walker.direction = dx < 0 ? -1 : 1;
				entity.walker.heading = Math.atan2(dy, dx);
				if (distance > step) {
					entity.position.x += (dx / distance) * step;
					entity.position.y += (dy / distance) * step;
				} else {
					entity.position.x = target.x;
					entity.position.y = target.y;
				}
				continue;
			}

			entity.walker.timer -= dt;

			if (entity.walker.timer <= 0) {
				const home = placeProducing(
					ctx.level.places,
					entity.position,
					"stamina",
				);
				if (!home) continue;
				const dx = home.position.x - entity.position.x;
				const dy = home.position.y - entity.position.y;
				const dist = Math.hypot(dx, dy);
				const pull = Math.min(
					Math.max(
						(dist - CAMPFIRE_WANDER_INNER_RADIUS) /
							(CAMPFIRE_WANDER_OUTER_RADIUS - CAMPFIRE_WANDER_INNER_RADIUS),
						0,
					),
					1,
				);
				const wanderRadius =
					CAMPFIRE_WANDER_FREE_RADIUS +
					(CAMPFIRE_WANDER_RETURN_RADIUS - CAMPFIRE_WANDER_FREE_RADIUS) * pull;
				const angle = ctx.rng.next() * Math.PI * 2;
				const radius = wanderRadius * Math.sqrt(ctx.rng.next());
				const destX = home.position.x + Math.cos(angle) * radius;
				const destY = home.position.y + Math.sin(angle) * radius;
				entity.walker.heading = Math.atan2(
					destY - entity.position.y,
					destX - entity.position.x,
				);
				entity.walker.direction = Math.cos(entity.walker.heading) < 0 ? -1 : 1;
				entity.walker.speed =
					WALK_MIN_SPEED + ctx.rng.next() * (WALK_MAX_SPEED - WALK_MIN_SPEED);
				entity.walker.timer =
					WALK_MIN_TURN_TIME +
					ctx.rng.next() * (WALK_MAX_TURN_TIME - WALK_MIN_TURN_TIME);
			}

			entity.position.x +=
				Math.cos(entity.walker.heading) * entity.walker.speed * dt;
			entity.position.y +=
				Math.sin(entity.walker.heading) * entity.walker.speed * dt;

			const halfWidth = entity.size.width / 2;
			const minX = halfWidth + WALK_EDGE_MARGIN;
			const maxX = Math.max(minX, MAP_WIDTH_PX - halfWidth - WALK_EDGE_MARGIN);
			if (entity.position.x < minX) {
				entity.position.x = minX;
				entity.walker.heading = Math.PI - entity.walker.heading;
				entity.walker.direction = 1;
			} else if (entity.position.x > maxX) {
				entity.position.x = maxX;
				entity.walker.heading = Math.PI - entity.walker.heading;
				entity.walker.direction = -1;
			}

			const halfHeight = entity.size.height / 2;
			const minY = halfHeight + WALK_EDGE_MARGIN;
			const maxY = Math.max(
				minY,
				MAP_HEIGHT_PX - halfHeight - WALK_EDGE_MARGIN,
			);
			if (entity.position.y < minY) {
				entity.position.y = minY;
				entity.walker.heading = -entity.walker.heading;
			} else if (entity.position.y > maxY) {
				entity.position.y = maxY;
				entity.walker.heading = -entity.walker.heading;
			}
		}
	};
};
