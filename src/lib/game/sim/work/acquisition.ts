import type { With } from "miniplex";
import type { LevelPort, WorldPort } from "../../runtime/ports.js";
import { WORK_FETCH_WATER_DURATION } from "../config.js";
import { countItem } from "../inventory.js";
import type { ResourceId } from "../resources.js";
import type {
	Entity,
	ResourceSourceInstance,
	ResourceSourceTarget,
	ResourceYield,
	Worker,
	WorkPhase,
} from "../types.js";

type ScaledEntity = With<Entity, "position" | "scale">;
type AcquisitionPort = WorldPort & LevelPort;

export interface AcquisitionMethod {
	readonly kind: ResourceSourceInstance["kind"];
	readonly resource: ResourceId;
	readonly priority: number;
	readonly action: WorkPhase["action"];
	readonly duration: number;
	readonly outputs: readonly {
		readonly resource: ResourceId;
		readonly count: number;
	}[];
}

export interface AcquisitionCandidate {
	readonly instance: ResourceSourceInstance;
	readonly method: AcquisitionMethod;
	readonly yield: ResourceYield;
	readonly distance: number;
}

const ACQUISITION_METHODS: readonly AcquisitionMethod[] = [
	{
		kind: "well",
		resource: "bucket_of_water",
		priority: 0,
		action: "idle",
		duration: WORK_FETCH_WATER_DURATION,
		outputs: [{ resource: "bucket_of_water", count: 1 }],
	},
	{
		kind: "river",
		resource: "bucket_of_water",
		priority: 1,
		action: "idle",
		duration: WORK_FETCH_WATER_DURATION,
		outputs: [{ resource: "bucket_of_water", count: 1 }],
	},
];

function methodFor(
	kind: ResourceSourceInstance["kind"],
	resource: ResourceId,
): AcquisitionMethod | undefined {
	return ACQUISITION_METHODS.find(
		(method) => method.kind === kind && method.resource === resource,
	);
}

function claimedSourceIds(ctx: WorldPort, entity: Entity): Set<string> {
	const claimed = new Set<string>();
	for (const other of ctx.world.with("worker")) {
		if (other === entity) continue;
		const refs = [other.worker?.targetRef, other.worker?.subroutine?.targetRef];
		for (const ref of refs) {
			if (ref?.kind === "resource_source" && ref.claimId) {
				claimed.add(ref.claimId);
			}
		}
	}
	return claimed;
}

export function resolveAcquisition(
	ctx: AcquisitionPort,
	entity: ScaledEntity,
	resource: ResourceId,
): AcquisitionCandidate | undefined {
	const origin = entity.position;
	if (!origin) return undefined;
	const claimed = claimedSourceIds(ctx, entity);
	let best: AcquisitionCandidate | undefined;

	for (const instance of ctx.level.resourceSources) {
		if (claimed.has(instance.id)) continue;
		const resourceYield = instance.yields.find(
			(entry) => entry.resource === resource,
		);
		if (!resourceYield) continue;
		const method = methodFor(instance.kind, resource);
		if (!method) continue;
		const distance = Math.hypot(
			instance.position.x - origin.x,
			instance.position.y - origin.y,
		);
		const candidate: AcquisitionCandidate = {
			instance,
			method,
			yield: resourceYield,
			distance,
		};
		if (!best) {
			best = candidate;
			continue;
		}
		if (method.priority !== best.method.priority) {
			if (method.priority < best.method.priority) best = candidate;
			continue;
		}
		if (distance !== best.distance) {
			if (distance < best.distance) best = candidate;
			continue;
		}
		if (resourceYield.extractionCost !== best.yield.extractionCost) {
			if (resourceYield.extractionCost < best.yield.extractionCost) {
				best = candidate;
			}
			continue;
		}
		if (instance.id < best.instance.id) best = candidate;
	}

	return best;
}

export function acquisitionTarget(
	candidate: AcquisitionCandidate,
): ResourceSourceTarget {
	return {
		kind: "resource_source",
		sourceId: candidate.instance.id,
		position: candidate.instance.position,
		claimId: candidate.instance.id,
	};
}

export function acquisitionPhases(
	candidate: AcquisitionCandidate,
): WorkPhase[] {
	return [
		{
			action: candidate.method.action,
			target: "resource_source",
			duration: candidate.method.duration,
			carryingEffect: {
				outputs: candidate.method.outputs.map((output) => ({ ...output })),
			},
		},
	];
}

export function firstMissingInput(
	worker: Worker,
	effect: { inputs?: readonly { resource: ResourceId; count: number }[] },
): ResourceId | undefined {
	const required: Partial<Record<ResourceId, number>> = {};
	for (const input of effect.inputs ?? []) {
		required[input.resource] = (required[input.resource] ?? 0) + input.count;
	}
	return (Object.keys(required) as ResourceId[]).find(
		(resource) =>
			countItem(worker.carrying, resource) < (required[resource] ?? 0),
	);
}
