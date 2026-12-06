import { WORK_SURFACES } from "./config.js";
import { createRng } from "./tiles/generate.js";
import { grid, scatter } from "./tiles/placement.js";
import type { TerrainGrid } from "./tiles/types.js";
import type { Position, WorkPointGroups, WorkSurfaceKind } from "./types.js";

export interface WorkSurfaceInstance {
	readonly kind: WorkSurfaceKind;
	readonly position: Position;
	readonly variant: number;
	readonly scale: number;
}

export interface WorkSurfaces {
	readonly surfaces: readonly WorkSurfaceInstance[];
	readonly workPoints: WorkPointGroups;
}

export function generateWorkSurfaces(
	terrain: TerrainGrid,
	origin: Position,
	positionsByKind: Partial<Record<WorkSurfaceKind, readonly Position[]>> = {},
): WorkSurfaces {
	const bounds = { width: terrain.width, height: terrain.height };
	const surfaces: WorkSurfaceInstance[] = [];
	const workPoints: WorkPointGroups = {
		bed: [],
		quarry: [],
		fishing_spot: [],
	};

	for (const kind of Object.keys(WORK_SURFACES) as WorkSurfaceKind[]) {
		const spec = WORK_SURFACES[kind];
		const rng = createRng(spec.seed);
		const positions =
			positionsByKind[kind] ??
			(spec.layout === "fixed"
				? spec.positions
				: spec.layout === "grid"
					? grid(spec.area, origin)
					: scatter(spec.area, origin, rng, bounds, terrain));
		if (spec.pointGroup) workPoints[spec.pointGroup] = positions;

		for (const [index, position] of positions.entries()) {
			surfaces.push({
				kind,
				position,
				variant: index % spec.variants,
				scale: spec.scaleMin + rng() * (spec.scaleMax - spec.scaleMin),
			});
		}
	}

	return { surfaces, workPoints };
}
