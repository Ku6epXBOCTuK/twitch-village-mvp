import type { With } from "miniplex";
import type { LevelPort, WorldPort } from "../../runtime/ports.js";
import {
	CAMPFIRE_POSITION,
	CHOP_STANDOFF,
	WORK_POINT_GROUPS,
} from "../config.js";
import { physicalSizeOf } from "../geometry.js";
import type {
	DynamicTargetKind,
	Entity,
	Position,
	Worker,
	WorkPhase,
	WorkTarget,
	WorkTargetKind,
} from "../types.js";

type ScaledEntity = With<Entity, "scale">;
type WorkTargetPort = WorldPort & LevelPort;

interface FixedSpec {
	kind: "fixed";
	position: Position;
}

interface PointsSpec {
	kind: "points";
	points: readonly Position[];
}

interface NearestSpec {
	kind: "nearest";
	pick: (
		ctx: WorkTargetPort,
		entity: ScaledEntity,
		worker: Worker,
		claimed: ReadonlySet<string>,
	) => WorkTarget | undefined;
}

type TargetSpec = FixedSpec | PointsSpec | NearestSpec;

function claimedIds(
	ctx: WorldPort,
	entity: Entity,
	kind: WorkTargetKind,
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
	kind: WorkTargetKind,
	points: readonly Position[],
	worker: Worker,
	claimed: ReadonlySet<string>,
): WorkTarget {
	let index = worker.pointIndex % points.length;
	for (let offset = 0; offset < points.length; offset++) {
		const candidate = (index + offset) % points.length;
		const claimId = `${kind}:${candidate}`;
		if (!claimed.has(claimId)) {
			index = candidate;
			break;
		}
	}
	worker.pointIndex = index;
	return {
		kind,
		position: points[index],
		pointIndex: index,
		claimId: `${kind}:${index}`,
	};
}

function pickTreeTarget(
	ctx: WorkTargetPort,
	entity: ScaledEntity,
	worker: Worker,
	claimed: ReadonlySet<string>,
): WorkTarget | undefined {
	const margin = physicalSizeOf(entity).height / 2;
	let nearest: Position | undefined;
	let nearestClaimId: string | undefined;
	let best = Infinity;
	let fallback: { position: Position; claimId: string } | undefined;
	let fallbackBest = Infinity;

	for (const tree of ctx.level.forest) {
		const claimId = `tree:${tree.x}:${tree.y}`;
		const distance = Math.hypot(
			tree.x - (entity.position?.x ?? 0),
			tree.y - (entity.position?.y ?? 0),
		);
		if (worker.lastClaimId === claimId) continue;
		if (claimed.has(claimId)) {
			if (distance < fallbackBest) {
				fallbackBest = distance;
				fallback = { position: { x: tree.x, y: tree.y }, claimId };
			}
			continue;
		}
		if (distance < best) {
			best = distance;
			nearest = { x: tree.x, y: tree.y };
			nearestClaimId = claimId;
		}
	}

	const picked =
		nearest && nearestClaimId
			? { position: nearest, claimId: nearestClaimId }
			: fallback;
	if (!picked) return undefined;

	const side = (entity.position?.x ?? 0) < picked.position.x ? -1 : 1;
	worker.lastClaimId = picked.claimId;
	return {
		kind: "tree",
		position: {
			x: picked.position.x + side * CHOP_STANDOFF,
			y: picked.position.y - margin,
		},
		facing: picked.position,
		claimId: picked.claimId,
	};
}

const TARGET_SPECS: Record<
	Exclude<WorkTargetKind, DynamicTargetKind>,
	TargetSpec
> = {
	bed: { kind: "points", points: WORK_POINT_GROUPS.bed },
	quarry: { kind: "points", points: WORK_POINT_GROUPS.quarry },
	tree: { kind: "nearest", pick: pickTreeTarget },
	campfire: { kind: "fixed", position: CAMPFIRE_POSITION },
	fishing_spot: { kind: "points", points: WORK_POINT_GROUPS.fishing_spot },
};

function isDynamicTargetKind(kind: WorkTargetKind): kind is DynamicTargetKind {
	return kind === "resource_source" || kind === "rest_source";
}

export function resolveWorkTarget(
	ctx: WorkTargetPort,
	entity: ScaledEntity,
	worker: Worker,
	phase: WorkPhase,
): WorkTarget | undefined {
	if (worker.targetRef?.kind === phase.target) return worker.targetRef;
	if (isDynamicTargetKind(phase.target)) {
		return worker.subroutine?.targetRef ?? worker.targetRef;
	}
	const spec = TARGET_SPECS[phase.target];
	if (spec.kind === "fixed") {
		return { kind: phase.target, position: spec.position };
	}
	const claimed = claimedIds(ctx, entity, phase.target);
	const target =
		spec.kind === "points"
			? pickPointsTarget(phase.target, spec.points, worker, claimed)
			: spec.pick(ctx, entity, worker, claimed);
	if (target?.claimId) worker.targetRef = target;
	return target;
}
