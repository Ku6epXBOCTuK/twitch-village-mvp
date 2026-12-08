import {
	PLACE_SPECS,
	type PlaceSpec,
	type ResourceExchange,
	type ResourceId,
} from "#lib/domain/catalog.js";
import { workCatalog } from "#lib/domain/work.js";
import { invariant } from "#lib/invariant.js";
import { WORK_INTEREST } from "../config.js";
import type { LevelPort, WorldPort } from "../context.js";
import { countItem, type Inventory } from "../inventory.js";
import { type PlaceInstance, placeProducing } from "../places.js";
import type { Entity, WorkPhase, WorkTarget } from "../types.js";

type ExchangePort = WorldPort & LevelPort;

function specOf(place: PlaceInstance): PlaceSpec {
	return PLACE_SPECS[place.kind];
}

export function interactionOf(place: PlaceInstance): {
	readonly action: WorkPhase["action"];
	readonly duration: number;
} {
	const interact = specOf(place).interact;
	if (interact) return interact;
	const phases = Object.values(workCatalog)
		.flatMap((work) => work.phases)
		.filter((phase) => phase.target === place.kind);
	const first = phases[0];
	invariant(first, `No interaction for place ${place.kind}`);
	return {
		action: first.action,
		duration: phases.reduce((total, phase) => total + phase.duration, 0),
	};
}

function claimedPlaceIds(ctx: WorldPort, entity: Entity): Set<string> {
	const claimed = new Set<string>();
	for (const other of ctx.world.with("worker")) {
		if (other === entity) continue;
		const refs = [other.worker?.targetRef, other.worker?.subroutine?.targetRef];
		for (const ref of refs) {
			if (ref?.claimId) claimed.add(ref.claimId);
		}
	}
	return claimed;
}

export function findProducer(
	ctx: ExchangePort,
	entity: Entity,
	resource: ResourceId,
): PlaceInstance | undefined {
	const origin = entity.position;
	if (!origin) return undefined;
	return placeProducing(
		ctx.level.places,
		origin,
		resource,
		claimedPlaceIds(ctx, entity),
	);
}

export function firstMissingExchange(
	inventory: Inventory,
	exchange: ResourceExchange,
): ResourceId | undefined {
	const required = new Map<ResourceId, number>();
	for (const stack of exchange.consumes) {
		required.set(
			stack.resource,
			(required.get(stack.resource) ?? 0) + stack.count,
		);
	}
	for (const [resource, count] of required) {
		if (countItem(inventory, resource) < count) return resource;
	}
	return undefined;
}

export function exchangePhases(place: PlaceInstance): WorkPhase[] {
	const { action, duration } = interactionOf(place);
	return [
		{
			action,
			target: place.kind,
			duration,
			interest: WORK_INTEREST[action],
		},
	];
}

export function exchangeTarget(place: PlaceInstance): WorkTarget {
	return { kind: place.kind, position: place.position, claimId: place.id };
}
