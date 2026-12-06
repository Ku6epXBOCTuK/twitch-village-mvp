import type { With } from "miniplex";
import type { LevelPort } from "../../runtime/ports.js";
import type {
	Entity,
	RestSourceInstance,
	RestSourceTarget,
	WorkPhase,
} from "../types.js";

type ScaledEntity = With<Entity, "position" | "scale">;

export function resolveRestSource(
	ctx: LevelPort,
	entity: ScaledEntity,
): RestSourceInstance | undefined {
	const origin = entity.position;
	if (!origin) return undefined;
	let best: { source: RestSourceInstance; distance: number } | undefined;

	for (const source of ctx.level.restSources) {
		const distance = Math.hypot(
			source.position.x - origin.x,
			source.position.y - origin.y,
		);
		if (
			!best ||
			distance < best.distance ||
			(distance === best.distance && source.id < best.source.id)
		) {
			best = { source, distance };
		}
	}

	return best?.source;
}

export function restTarget(source: RestSourceInstance): RestSourceTarget {
	return {
		kind: "rest_source",
		sourceId: source.id,
		position: source.position,
	};
}

export function restPhases(
	source: RestSourceInstance,
	duration = source.duration,
): WorkPhase[] {
	return [
		{
			action: "idle",
			target: "rest_source",
			duration,
			staminaEffect: { restore: "full" },
		},
	];
}
