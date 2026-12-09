import type { TerrainGrid, TerrainId } from "#lib/domain/tiles.js";
import {
	MAP_BORDER_CELLS,
	MAP_CONTENT_HEIGHT_CELLS,
	MAP_CONTENT_WIDTH_CELLS,
	MAP_HEIGHT_CELLS,
	MAP_SEED,
	MAP_WIDTH_CELLS,
} from "../config.js";

export function createRng(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

const index = (grid: TerrainGrid, x: number, y: number) => y * grid.width + x;
const inside = (grid: TerrainGrid, x: number, y: number) =>
	x >= 0 && y >= 0 && x < grid.width && y < grid.height;

function paint(grid: TerrainGrid, x: number, y: number, terrain: TerrainId) {
	if (!inside(grid, x, y)) return;
	grid.cells[index(grid, x, y)] = terrain;
}

function paintSpan(
	grid: TerrainGrid,
	cx: number,
	y: number,
	radius: number,
	terrain: TerrainId,
) {
	const minX = Math.max(0, Math.floor(cx - radius));
	const maxX = Math.min(grid.width - 1, Math.ceil(cx + radius));
	for (let x = minX; x <= maxX; x++) paint(grid, x, y, terrain);
}

function riverCenterX(
	baseX: number,
	y: number,
	height: number,
	amplitude: number,
	phase: number,
): number {
	const t = y / Math.max(1, height - 1);
	const wave = Math.sin(t * Math.PI * 2.2 + phase) * amplitude;
	const drift = Math.sin(t * Math.PI * 0.7 + phase * 0.5) * amplitude * 0.45;
	return baseX + wave + drift;
}

function smoothTips(grid: TerrainGrid) {
	const dirs = [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1],
	];
	for (let pass = 0; pass < 4; pass++) {
		let changed = false;
		for (let y = 0; y < grid.height; y++) {
			for (let x = 0; x < grid.width; x++) {
				const own = grid.cells[index(grid, x, y)];
				const counts = new Map<TerrainId, number>();
				for (const [dx, dy] of dirs) {
					const nx = x + dx;
					const ny = y + dy;
					const t = inside(grid, nx, ny)
						? grid.cells[index(grid, nx, ny)]
						: "grass";
					if (t !== own) counts.set(t, (counts.get(t) ?? 0) + 1);
				}
				const diffTotal = [...counts.values()].reduce((a, b) => a + b, 0);
				if (diffTotal < 3) continue;
				let best: TerrainId = own;
				let bestCount = 0;
				for (const [t, c] of counts) {
					if (c > bestCount) {
						best = t;
						bestCount = c;
					}
				}
				if (best !== own) {
					grid.cells[index(grid, x, y)] = best;
					changed = true;
				}
			}
		}
		if (!changed) break;
	}
}

export function generateMap(
	width: number,
	height: number,
	rng: () => number,
): TerrainGrid {
	const grid: TerrainGrid = {
		width,
		height,
		cells: Array.from({ length: width * height }, () => "grass"),
	};

	const phase = rng() * Math.PI * 2;
	const baseX = Math.floor(width * 0.84 + rng() * width * 0.04);
	const amplitude = Math.max(3, Math.floor(width * 0.045));
	const waterRadius = 2.5;
	const sandRadius = 6;

	for (let y = 0; y < height; y++) {
		const cx = riverCenterX(baseX, y, height, amplitude, phase);
		paintSpan(grid, cx, y, sandRadius, "sand");
	}

	for (let y = 0; y < height; y++) {
		const cx = riverCenterX(baseX, y, height, amplitude, phase);
		paintSpan(grid, cx, y, waterRadius, "water");
	}

	smoothTips(grid);

	return grid;
}

export function createDefaultTerrain(): TerrainGrid {
	const content = generateMap(
		MAP_CONTENT_WIDTH_CELLS,
		MAP_CONTENT_HEIGHT_CELLS,
		createRng(MAP_SEED),
	);

	const total: TerrainGrid = {
		width: MAP_WIDTH_CELLS,
		height: MAP_HEIGHT_CELLS,
		cells: Array.from(
			{ length: MAP_WIDTH_CELLS * MAP_HEIGHT_CELLS },
			() => "grass",
		),
	};
	for (let y = 0; y < content.height; y++) {
		for (let x = 0; x < content.width; x++) {
			total.cells[
				(y + MAP_BORDER_CELLS) * total.width + (x + MAP_BORDER_CELLS)
			] = content.cells[y * content.width + x];
		}
	}
	return total;
}
