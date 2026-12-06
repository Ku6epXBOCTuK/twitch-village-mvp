import type { With } from "miniplex";
import type { LevelPort, WorldPort } from "../../runtime/ports.js";
import { CAMPFIRE_POSITION, CHOP_STANDOFF } from "../config.js";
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
	points: (ctx: WorkTargetPort) => readonly Position[];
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

	for (const tree of ctx.level.surfaces) {
		if (tree.kind !== "tree") continue;
		const { x, y } = tree.position;
		const claimId = `tree:${x}:${y}`;
		const distance = Math.hypot(
			x - (entity.position?.x ?? 0),
			y - (entity.position?.y ?? 0),
		);
		if (worker.lastClaimId === claimId) continue;
		if (claimed.has(claimId)) {
			if (distance < fallbackBest) {
				fallbackBest = distance;
				fallback = { position: { x, y }, claimId };
			}
			continue;
		}
		if (distance < best) {
			best = distance;
			nearest = { x, y };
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
	bed: { kind: "points", points: (ctx) => ctx.level.workPoints.bed },
	quarry: { kind: "points", points: (ctx) => ctx.level.workPoints.quarry },
	tree: { kind: "nearest", pick: pickTreeTarget },
	campfire: { kind: "fixed", position: CAMPFIRE_POSITION },
	fishing_spot: {
		kind: "points",
		points: (ctx) => ctx.level.workPoints.fishing_spot,
	},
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
			? pickPointsTarget(phase.target, spec.points(ctx), worker, claimed)
			: spec.pick(ctx, entity, worker, claimed);
	if (target?.claimId) worker.targetRef = target;
	return target;
}
