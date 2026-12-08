import { logger } from "#lib/logger.js";
import {
	applyCameraCommands,
	cameraReset,
	cameraStop,
	findCamera,
} from "../camera.js";
import type { GameRuntime } from "../context.js";
import { segmentAt, TIMELINES, totalDuration } from "../timelines.js";
import type { Entity } from "../types.js";
import type { SystemFactory } from "./types.js";

export const createTimelineSystem: SystemFactory<GameRuntime> = (ctx) => {
	const tracked: Set<Entity> = new Set();

	return (dt) => {
		const requests = [...ctx.world.with("timeline")];
		const active: Set<Entity> = new Set(requests);
		const camera = findCamera(ctx.world);

		for (const entity of [...tracked]) {
			if (active.has(entity)) continue;
			tracked.delete(entity);
			if (requests.length === 0 && camera) {
				cameraReset(camera.camera, ctx.viewport.screen);
			}
		}

		for (const request of requests) {
			const timeline = request.timeline;
			const definition = TIMELINES[timeline.definitionId];
			if (!ctx.world.entities.includes(timeline.target)) {
				ctx.world.remove(request);
				tracked.delete(request);
				if (camera) cameraReset(camera.camera, ctx.viewport.screen);
				continue;
			}

			if (!tracked.has(request)) {
				tracked.add(request);
				if (camera) cameraStop(camera.camera);
				logger.debug("[timeline] start", {
					definition: timeline.definitionId,
					x: timeline.target.position.x,
					y: timeline.target.position.y,
				});
				if (camera) {
					applyCameraCommands(
						camera.camera,
						definition.steps[0].camera ?? [],
						timeline.target,
						definition.steps[0].duration,
						ctx.viewport.screen,
					);
				}
			}

			timeline.elapsed += dt;
			const segment = segmentAt(definition, timeline.elapsed);
			while (timeline.segment < segment.index) {
				timeline.segment++;
				const step = definition.steps[timeline.segment];
				if (camera) {
					applyCameraCommands(
						camera.camera,
						step.camera ?? [],
						timeline.target,
						step.duration,
						ctx.viewport.screen,
					);
				}
			}

			if (timeline.elapsed >= totalDuration(definition)) {
				ctx.world.remove(request);
				tracked.delete(request);
			}
		}
	};
};
