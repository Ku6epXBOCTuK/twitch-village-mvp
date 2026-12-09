import {
	PLACE_KINDS,
	PLACE_SPECS,
	type PlaceKind,
	type ResourceId,
} from "#lib/domain/catalog.js";
import type { TerrainGrid } from "#lib/domain/tiles.js";
import { PLACE_LAYOUTS } from "./config.js";
import { createRng } from "./tiles/generate.js";
import { grid, scatter } from "./tiles/placement.js";
import type { Position } from "./types.js";

export interface PlaceInstance {
	readonly id: string;
	readonly kind: PlaceKind;
	readonly position: Position;
	readonly variant: number;
	readonly scale: number;
}

export function generatePlaces(
	terrain: TerrainGrid,
	origin: Position,
	positionsByKind: Partial<Record<PlaceKind, readonly Position[]>> = {},
): PlaceInstance[] {
	const bounds = { width: terrain.width, height: terrain.height };
	const places: PlaceInstance[] = [];

	for (const kind of PLACE_KINDS) {
		const layout = PLACE_LAYOUTS[kind];
		const rng = createRng(layout.seed);
		const positions =
			positionsByKind[kind] ??
			(layout.layout.kind === "fixed"
				? layout.layout.positions
				: layout.layout.kind === "grid"
					? grid(layout.layout.area, origin)
					: scatter(layout.layout.area, origin, rng, bounds, terrain));

		for (const [index, position] of positions.entries()) {
			places.push({
				id: `${kind}:${index}`,
				kind,
				position,
				variant: index % layout.variants,
				scale: layout.scaleMin + rng() * (layout.scaleMax - layout.scaleMin),
			});
		}
	}

	return places;
}

export function placesOfKind(
	places: readonly PlaceInstance[],
	kind: PlaceKind,
): readonly PlaceInstance[] {
	return places.filter((place) => place.kind === kind);
}

export function placeProducing(
	places: readonly PlaceInstance[],
	origin: Position,
	resource: ResourceId,
	claimed: ReadonlySet<string> = new Set(),
): PlaceInstance | undefined {
	let best:
		| {
				readonly place: PlaceInstance;
				readonly priority: number;
				readonly distance: number;
		  }
		| undefined;

	for (const place of places) {
		if (claimed.has(place.id)) continue;
		const spec = PLACE_SPECS[place.kind];
		if (!spec.produces.some((stack) => stack.resource === resource)) continue;
		const distance = Math.hypot(
			place.position.x - origin.x,
			place.position.y - origin.y,
		);
		if (
			!best ||
			spec.priority < best.priority ||
			(spec.priority === best.priority && distance < best.distance) ||
			(spec.priority === best.priority &&
				distance === best.distance &&
				place.id < best.place.id)
		) {
			best = { place, priority: spec.priority, distance };
		}
	}

	return best?.place;
}
