import type {
	Corner,
	Direction,
	TerrainGrid,
	TerrainId,
	TileResult,
} from "#lib/domain/tiles.js";
import {
	BOUNDARIES,
	type BoundaryDef,
	boundaryFor,
	EDGE_ROLE,
	INNER_CORNER_ROLE,
	middleTile,
	OUTER_CORNER_ROLE,
	TERRAIN_PRIORITY,
	tileFor,
} from "./atlas.js";

export interface BoundaryAnalysis {
	boundary: BoundaryDef;
	enclosedOuter: ReadonlySet<number>;
	outerCorners: ReadonlyMap<number, Corner>;
}

export interface TerrainAnalysis {
	byBoundary: BoundaryAnalysis[];
}

const DIRECTIONS: Direction[] = ["n", "e", "s", "w"];
const DELTA: Record<Direction, [number, number]> = {
	n: [0, -1],
	e: [1, 0],
	s: [0, 1],
	w: [-1, 0],
};
const BIT: Record<Direction, number> = { n: 1, e: 2, s: 4, w: 8 };
const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
	n: "s",
	e: "w",
	s: "n",
	w: "e",
};

const CORNER_DIRS: Record<Corner, [Direction, Direction]> = {
	nw: ["n", "w"],
	ne: ["n", "e"],
	se: ["s", "e"],
	sw: ["s", "w"],
};
const CORNER_MASK: Record<Corner, number> = {
	nw: BIT.n | BIT.w,
	ne: BIT.n | BIT.e,
	se: BIT.s | BIT.e,
	sw: BIT.s | BIT.w,
};
const OPPOSITE_CORNER: Record<Corner, Corner> = {
	nw: "se",
	ne: "sw",
	se: "nw",
	sw: "ne",
};

const index = (grid: TerrainGrid, x: number, y: number) => y * grid.width + x;
const inside = (grid: TerrainGrid, x: number, y: number) =>
	x >= 0 && y >= 0 && x < grid.width && y < grid.height;

function terrainAt(
	grid: TerrainGrid,
	x: number,
	y: number,
): TerrainId | undefined {
	if (!inside(grid, x, y)) return undefined;
	return grid.cells[index(grid, x, y)];
}

function neighbor(
	grid: TerrainGrid,
	x: number,
	y: number,
	direction: Direction,
): TerrainId | undefined {
	const [dx, dy] = DELTA[direction];
	return terrainAt(grid, x + dx, y + dy);
}

function diagonalIndex(
	grid: TerrainGrid,
	x: number,
	y: number,
	corner: Corner,
): number | undefined {
	const [first, second] = CORNER_DIRS[corner];
	const [fx, fy] = DELTA[first];
	const [sx, sy] = DELTA[second];
	const dx = x + fx + sx;
	const dy = y + fy + sy;
	if (!inside(grid, dx, dy)) return undefined;
	return index(grid, dx, dy);
}

function cornerForMask(mask: number): Corner | undefined {
	return (Object.keys(CORNER_MASK) as Corner[]).find(
		(corner) => CORNER_MASK[corner] === mask,
	);
}

export function neighborMask(
	grid: TerrainGrid,
	cell: number,
	of: TerrainId,
): number {
	const x = cell % grid.width;
	const y = Math.floor(cell / grid.width);
	let mask = 0;
	for (const direction of DIRECTIONS) {
		if (neighbor(grid, x, y, direction) === of) mask |= BIT[direction];
	}
	return mask;
}

function findEnclosedOuter(
	grid: TerrainGrid,
	boundary: BoundaryDef,
): Set<number> {
	const visited = new Uint8Array(grid.cells.length);
	const enclosed = new Set<number>();

	for (let start = 0; start < grid.cells.length; start++) {
		if (grid.cells[start] !== boundary.outer || visited[start]) continue;

		const component: number[] = [];
		const stack = [start];
		visited[start] = 1;
		let touchesEdge = false;
		let surroundedByInner = true;

		while (stack.length > 0) {
			const current = stack.pop() as number;
			component.push(current);
			const cx = current % grid.width;
			const cy = Math.floor(current / grid.width);
			if (
				cx === 0 ||
				cy === 0 ||
				cx === grid.width - 1 ||
				cy === grid.height - 1
			) {
				touchesEdge = true;
			}
			for (const direction of DIRECTIONS) {
				const [dx, dy] = DELTA[direction];
				const nx = cx + dx;
				const ny = cy + dy;
				if (!inside(grid, nx, ny)) continue;
				const next = index(grid, nx, ny);
				const terrain = grid.cells[next];
				if (terrain === boundary.outer && !visited[next]) {
					visited[next] = 1;
					stack.push(next);
				} else if (terrain !== boundary.outer && terrain !== boundary.inner) {
					surroundedByInner = false;
				}
			}
		}

		if (!touchesEdge && surroundedByInner) {
			for (const cell of component) enclosed.add(cell);
		}
	}

	return enclosed;
}

function findOuterCorners(
	grid: TerrainGrid,
	boundary: BoundaryDef,
	enclosedOuter: ReadonlySet<number>,
): Map<number, Corner> {
	const corners = new Map<number, Corner>();
	for (const cell of enclosedOuter) {
		const x = cell % grid.width;
		const y = Math.floor(cell / grid.width);
		let mask = 0;
		for (const direction of DIRECTIONS) {
			if (neighbor(grid, x, y, direction) === boundary.inner)
				mask |= BIT[direction];
		}
		const innerCorner = cornerForMask(mask);
		if (innerCorner) corners.set(cell, OPPOSITE_CORNER[innerCorner]);
	}
	return corners;
}

export function analyzeTerrain(grid: TerrainGrid): TerrainAnalysis {
	return {
		byBoundary: BOUNDARIES.map((boundary) => {
			const enclosedOuter = findEnclosedOuter(grid, boundary);
			return {
				boundary,
				enclosedOuter,
				outerCorners: findOuterCorners(grid, boundary, enclosedOuter),
			};
		}),
	};
}

function boundaryPriority(boundary: BoundaryDef): number {
	return (
		TERRAIN_PRIORITY[boundary.inner] * 10 + TERRAIN_PRIORITY[boundary.outer]
	);
}

function resolveBoundary(
	cellTerrain: TerrainId,
	neighborTerrains: TerrainId[],
): BoundaryDef | undefined {
	let best: BoundaryDef | undefined;
	for (const other of neighborTerrains) {
		if (other === cellTerrain) continue;
		const boundary = boundaryFor(cellTerrain, other);
		if (!boundary) continue;
		if (!best || boundaryPriority(boundary) > boundaryPriority(best)) {
			best = boundary;
		}
	}
	return best;
}

function differentNeighborTerrains(
	grid: TerrainGrid,
	x: number,
	y: number,
	own: TerrainId,
): TerrainId[] {
	const result: TerrainId[] = [];
	for (const direction of DIRECTIONS) {
		const terrain = neighbor(grid, x, y, direction);
		if (terrain && terrain !== own && !result.includes(terrain))
			result.push(terrain);
	}
	return result;
}

function externalInnerCorner(
	grid: TerrainGrid,
	x: number,
	y: number,
	boundary: BoundaryDef,
	outerCorners: ReadonlyMap<number, Corner>,
): Corner | undefined {
	for (const corner of Object.keys(CORNER_DIRS) as Corner[]) {
		const [first, second] = CORNER_DIRS[corner];
		if (
			neighbor(grid, x, y, first) !== boundary.inner ||
			neighbor(grid, x, y, second) !== boundary.inner
		) {
			continue;
		}
		const diagonal = diagonalIndex(grid, x, y, corner);
		if (
			diagonal !== undefined &&
			grid.cells[diagonal] === boundary.outer &&
			!outerCorners.has(diagonal)
		) {
			return corner;
		}
	}
	return undefined;
}

export function mapTerrain(
	grid: TerrainGrid,
	analysis: TerrainAnalysis,
): TileResult[] {
	const byBoundary = new Map(
		analysis.byBoundary.map((entry) => [entry.boundary.id, entry]),
	);
	const result: TileResult[] = [];

	for (let y = 0; y < grid.height; y++) {
		for (let x = 0; x < grid.width; x++) {
			const cell = index(grid, x, y);
			const own = grid.cells[cell];
			const diffs = differentNeighborTerrains(grid, x, y, own);

			if (diffs.length === 0) {
				let placed = false;
				for (const boundary of BOUNDARIES) {
					if (boundary.inner !== own) continue;
					const entry = byBoundary.get(boundary.id);
					const outerCorners = entry?.outerCorners ?? new Map<number, Corner>();
					const corner = externalInnerCorner(
						grid,
						x,
						y,
						boundary,
						outerCorners,
					);
					if (corner) {
						result.push({
							tile: tileFor(boundary.id, INNER_CORNER_ROLE[corner]),
							invalid: false,
							reason: "innerCornerExternal",
						});
						placed = true;
						break;
					}
				}
				if (!placed) {
					result.push({
						tile: middleTile(own),
						invalid: false,
						reason: "plain",
					});
				}
				continue;
			}

			const boundary = resolveBoundary(own, diffs);
			if (!boundary) {
				result.push({
					tile: middleTile(own),
					invalid: true,
					reason: "unrepresentable",
				});
				continue;
			}

			const entry = byBoundary.get(boundary.id);
			const enclosedOuter = entry?.enclosedOuter ?? new Set<number>();
			const outerCorners = entry?.outerCorners ?? new Map<number, Corner>();

			if (own === boundary.outer) {
				const corner = outerCorners.get(cell);
				if (corner) {
					result.push({
						tile: tileFor(boundary.id, INNER_CORNER_ROLE[corner]),
						invalid: false,
						reason: "innerCornerInternal",
					});
					continue;
				}
				if (enclosedOuter.has(cell)) {
					const innerMask = neighborMask(grid, cell, boundary.inner);
					const sides = DIRECTIONS.filter((d) => innerMask & BIT[d]);
					if (sides.length === 1) {
						result.push({
							tile: tileFor(
								boundary.id,
								EDGE_ROLE[OPPOSITE_DIRECTION[sides[0]]],
							),
							invalid: false,
							reason: "edgeOfEnclosedBase",
						});
						continue;
					}
					result.push({
						tile: middleTile(own),
						invalid: true,
						reason: "unrepresentable",
					});
					continue;
				}
				result.push({
					tile: middleTile(own),
					invalid: false,
					reason: "plain",
				});
				continue;
			}

			if (own === boundary.inner) {
				const outerMask = neighborMask(grid, cell, boundary.outer);
				let ownedMask = 0;
				let plainMask = 0;
				for (const direction of DIRECTIONS) {
					if (!(outerMask & BIT[direction])) continue;
					const [dx, dy] = DELTA[direction];
					const neighborCell = index(grid, x + dx, y + dy);
					if (
						outerCorners.has(neighborCell) ||
						enclosedOuter.has(neighborCell)
					) {
						ownedMask |= BIT[direction];
					} else {
						plainMask |= BIT[direction];
					}
				}

				if (plainMask === 0) {
					const corner = externalInnerCorner(
						grid,
						x,
						y,
						boundary,
						outerCorners,
					);
					result.push({
						tile: corner
							? tileFor(boundary.id, INNER_CORNER_ROLE[corner])
							: middleTile(own),
						invalid: false,
						reason: corner ? "innerCornerExternal" : "plain",
					});
					continue;
				}

				if (ownedMask > 0) {
					result.push({
						tile: middleTile(own),
						invalid: true,
						reason: "unrepresentable",
					});
					continue;
				}

				const sides = DIRECTIONS.filter((d) => plainMask & BIT[d]);
				if (sides.length === 1) {
					result.push({
						tile: tileFor(boundary.id, EDGE_ROLE[sides[0]]),
						invalid: false,
						reason: "edge",
					});
					continue;
				}

				const corner = cornerForMask(plainMask);
				if (!corner) {
					result.push({
						tile: middleTile(own),
						invalid: true,
						reason: "unrepresentable",
					});
					continue;
				}

				const diagonal = diagonalIndex(grid, x, y, OPPOSITE_CORNER[corner]);
				const diagonalIsInner =
					diagonal !== undefined && grid.cells[diagonal] === boundary.inner;
				result.push({
					tile: diagonalIsInner
						? tileFor(boundary.id, OUTER_CORNER_ROLE[corner])
						: tileFor(boundary.id, INNER_CORNER_ROLE[corner]),
					invalid: false,
					reason: diagonalIsInner ? "outerCorner" : "innerCornerExternal",
				});
				continue;
			}

			result.push({
				tile: middleTile(own),
				invalid: true,
				reason: "unrepresentable",
			});
		}
	}

	return result;
}

export function autotile(grid: TerrainGrid): TileResult[] {
	return mapTerrain(grid, analyzeTerrain(grid));
}

export function describeMask(mask: number): string {
	if (mask === 0) return "нет границы";
	const names: Record<Direction, string> = { n: "С", e: "В", s: "Ю", w: "З" };
	return DIRECTIONS.filter((direction) => mask & BIT[direction])
		.map((direction) => names[direction])
		.join("");
}
