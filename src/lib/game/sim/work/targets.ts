import type { With } from "miniplex";
import { PLACE_SPECS, type PlaceKind } from "#lib/domain/catalog.js";
import { CHOP_STANDOFF } from "../config.js";
import type { LevelPort, WorldPort } from "../context.js";
import { physicalSizeOf } from "../geometry.js";
import { type PlaceInstance, placesOfKind } from "../places.js";
import type {
	Entity,
	Position,
	Worker,
	WorkPhase,
	WorkTarget,
} from "../types.js";

type ScaledEntity = With<Entity, "scale">;
type WorkTargetPort = WorldPort & LevelPort;

function claimedIds(
	ctx: WorldPort,
	entity: Entity,
	kind: PlaceKind,
): Set<string> {
	const claimed = new Set<string>();
	for (const other of ctx.world.with("worker")) {
		if (other === entity) continue;
		const ref = other.worker?.targetRef;
		if (ref?.kind === kind && ref.claimId) {
			claimed.add(ref.claimId);
		}
	}
	return claimed;
}

function pickPointsTarget(
	kind: PlaceKind,
	points: readonly Position[],
	worker: Worker,
	claimed: ReadonlySet<string>,
): WorkTarget {
	let index = (worker.pointIndices[kind] ?? 0) % points.length;
	for (let offset = 0; offset < points.length; offset++) {
		const candidate = (index + offset) % points.length;
		const claimId = `${kind}:${candidate}`;
		if (!claimed.has(claimId)) {
			index = candidate;
			break;
		}
	}
	worker.pointIndices[kind] = index;
	return {
		kind,
		position: points[index],
		pointIndex: index,
		claimId: `${kind}:${index}`,
	};
}

function pickNearestTarget(
	kind: PlaceKind,
	places: readonly PlaceInstance[],
	entity: ScaledEntity,
	worker: Worker,
	claimed: ReadonlySet<string>,
): WorkTarget | undefined {
	const margin = physicalSizeOf(entity).height / 2;
	let nearest: PlaceInstance | undefined;
	let nearestClaimId: string | undefined;
	let best = Infinity;
	let fallback: { place: PlaceInstance; claimId: string } | undefined;
	let fallbackBest = Infinity;

	for (const place of places) {
		const { x, y } = place.position;
		const claimId = `${kind}:${x}:${y}`;
		const distance = Math.hypot(
			x - (entity.position?.x ?? 0),
			y - (entity.position?.y ?? 0),
		);
		if (worker.lastClaimId === claimId) continue;
		if (claimed.has(claimId)) {
			if (distance < fallbackBest) {
				fallbackBest = distance;
				fallback = { place, claimId };
			}
			continue;
		}
		if (distance < best) {
			best = distance;
			nearest = place;
			nearestClaimId = claimId;
		}
	}

	const picked =
		nearest && nearestClaimId
			? { place: nearest, claimId: nearestClaimId }
			: fallback
				? { place: fallback.place, claimId: fallback.claimId }
				: undefined;
	if (!picked) return undefined;

	const side = (entity.position?.x ?? 0) < picked.place.position.x ? -1 : 1;
	worker.lastClaimId = picked.claimId;
	return {
		kind,
		position: {
			x: picked.place.position.x + side * CHOP_STANDOFF,
			y: picked.place.position.y - margin,
		},
		facing: picked.place.position,
		claimId: picked.claimId,
	};
}

export function resolvePlaceTarget(
	ctx: WorkTargetPort,
	entity: ScaledEntity,
	worker: Worker,
	phase: WorkPhase,
): WorkTarget | undefined {
	if (worker.targetRef?.kind === phase.target) return worker.targetRef;
	const claimed = claimedIds(ctx, entity, phase.target);
	const target =
		PLACE_SPECS[phase.target].selection === "nearest"
			? pickNearestTarget(
					phase.target,
					placesOfKind(ctx.level.places, phase.target),
					entity,
					worker,
					claimed,
				)
			: pickPointsTarget(
					phase.target,
					ctx.level.placePoints[phase.target],
					worker,
					claimed,
				);
	if (target?.claimId) worker.targetRef = target;
	return target;
}
