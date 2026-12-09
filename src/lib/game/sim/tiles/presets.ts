import type { BoundaryId, TerrainGrid, TerrainId } from "#lib/domain/tiles.js";

export interface GridPreset {
	id: string;
	name: string;
	boundaryId?: BoundaryId;
	grid: TerrainGrid;
}

const TERRAIN_CHAR: Record<string, TerrainId> = {
	".": "grass",
	s: "sand",
	w: "water",
};

function fromRows(rows: string[]): TerrainGrid {
	const width = rows[0].length;
	return {
		width,
		height: rows.length,
		cells: rows
			.join("")
			.split("")
			.map((cell) => TERRAIN_CHAR[cell] ?? "grass"),
	};
}

const grassSand: GridPreset[] = [
	{
		id: "gs-blob",
		name: "Пятно песка",
		boundaryId: "grass-sand",
		grid: fromRows([
			"............",
			"....sss.....",
			"...sssss....",
			"...sssss....",
			"...sssss....",
			"....sss.....",
			"............",
			"............",
		]),
	},
	{
		id: "gs-island",
		name: "Островок травы",
		boundaryId: "grass-sand",
		grid: fromRows([
			"ssssssssssss",
			"ssssssssssss",
			"ssssssssssss",
			"sssss..sssss",
			"sssss..sssss",
			"ssssssssssss",
			"ssssssssssss",
			"ssssssssssss",
		]),
	},
	{
		id: "gs-hole",
		name: "Дырка травы 3×3 в песке",
		boundaryId: "grass-sand",
		grid: fromRows([
			"ssssssssssss",
			"ssssssssssss",
			"ssss...sssss",
			"ssss...sssss",
			"ssss...sssss",
			"ssssssssssss",
			"ssssssssssss",
			"ssssssssssss",
		]),
	},
	{
		id: "gs-mixed",
		name: "Пятно и островок",
		boundaryId: "grass-sand",
		grid: fromRows([
			"............",
			"..ssss..ssss",
			".ssssss.ssss",
			".ssssssss..s",
			".ssssssss..s",
			"..ssss..ssss",
			"........ssss",
			"............",
		]),
	},
	{
		id: "gs-corridor",
		name: "Тропинка в одну клетку",
		boundaryId: "grass-sand",
		grid: fromRows([
			"............",
			"............",
			"............",
			"..ssssssss..",
			"............",
			"............",
			"............",
			"............",
		]),
	},
	{
		id: "gs-empty",
		name: "Пустая трава",
		boundaryId: "grass-sand",
		grid: fromRows([
			"............",
			"............",
			"............",
			"............",
			"............",
			"............",
			"............",
			"............",
		]),
	},
];

const waterGrass: GridPreset[] = [
	{
		id: "wg-blob",
		name: "Водоём",
		boundaryId: "water-grass",
		grid: fromRows([
			"............",
			"....www.....",
			"...wwwww....",
			"...wwwww....",
			"...wwwww....",
			"....www.....",
			"............",
			"............",
		]),
	},
	{
		id: "wg-island",
		name: "Островок травы в воде",
		boundaryId: "water-grass",
		grid: fromRows([
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwww..wwwww",
			"wwwww..wwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
		]),
	},
	{
		id: "wg-hole",
		name: "Дырка травы 3×3 в воде",
		boundaryId: "water-grass",
		grid: fromRows([
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwww...wwwww",
			"wwww...wwwww",
			"wwww...wwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
		]),
	},
	{
		id: "wg-mixed",
		name: "Водоём и островок",
		boundaryId: "water-grass",
		grid: fromRows([
			"............",
			"..wwww..wwww",
			".wwwwww.wwww",
			".wwwwwwww..w",
			".wwwwwwww..w",
			"..wwww..wwww",
			"........wwww",
			"............",
		]),
	},
	{
		id: "wg-corridor",
		name: "Река в одну клетку",
		boundaryId: "water-grass",
		grid: fromRows([
			"............",
			"............",
			"............",
			"..wwwwwwww..",
			"............",
			"............",
			"............",
			"............",
		]),
	},
];

const waterSand: GridPreset[] = [
	{
		id: "ws-blob",
		name: "Водоём на песке",
		boundaryId: "water-sand",
		grid: fromRows([
			"ssssssssssss",
			"sssswwwsssss",
			"ssswwwwwssss",
			"ssswwwwwssss",
			"ssswwwwwssss",
			"sssswwwsssss",
			"ssssssssssss",
			"ssssssssssss",
		]),
	},
	{
		id: "ws-island",
		name: "Островок песка в воде",
		boundaryId: "water-sand",
		grid: fromRows([
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwwwsswwwww",
			"wwwwwsswwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
		]),
	},
	{
		id: "ws-hole",
		name: "Дырка песка 3×3 в воде",
		boundaryId: "water-sand",
		grid: fromRows([
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwwssswwwww",
			"wwwwssswwwww",
			"wwwwssswwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
			"wwwwwwwwwwww",
		]),
	},
	{
		id: "ws-mixed",
		name: "Водоём и островок на песке",
		boundaryId: "water-sand",
		grid: fromRows([
			"ssssssssssss",
			"sswwwwsswwww",
			"swwwwwwswwww",
			"swwwwwwwwssw",
			"swwwwwwwwssw",
			"sswwwwsswwww",
			"sssssssswwww",
			"ssssssssssss",
		]),
	},
	{
		id: "ws-corridor",
		name: "Река в одну клетку на песке",
		boundaryId: "water-sand",
		grid: fromRows([
			"ssssssssssss",
			"ssssssssssss",
			"ssssssssssss",
			"sswwwwwwwwss",
			"ssssssssssss",
			"ssssssssssss",
			"ssssssssssss",
			"ssssssssssss",
		]),
	},
];

const mixed: GridPreset[] = [
	{
		id: "mix-river",
		name: "Река с песчаным берегом",
		grid: fromRows([
			"....................",
			"....................",
			"..ssssssssssssss....",
			"..ssssssssssssss....",
			"..sssswwwwwwssss....",
			"..sssswwwwwwssss....",
			"..sssswwwwwwssss....",
			"..sssswwwwwwssss....",
			"..sssswwwwwwssss....",
			"..sssswwwwwwssss....",
			"..ssssssssssssss....",
			"..ssssssssssssss....",
			"....................",
			"....................",
		]),
	},
	{
		id: "mix-islands",
		name: "Островки и берег",
		grid: fromRows([
			"........................",
			"........................",
			"..ssssssss..............",
			"..ssssssss..............",
			"..sswwwwss....wwwwww....",
			"..sswwwwss...wwwwwwww...",
			"..sswwwwss...ww....ww...",
			"..sswwwwss...ww....ww...",
			"..ssssssss...wwwwwwww...",
			"..ssssssss....wwwwww....",
			"........................",
			"........ssssssss........",
			"........ssssssss........",
			".......ssswwwwsss.......",
			".......ssswwwwsss.......",
			".......ssswwwwsss.......",
			".......ssswwwwsss.......",
			"........ssssssss........",
			"........ssssssss........",
			"........................",
		]),
	},
];

export const PRESETS: GridPreset[] = [
	...grassSand,
	...waterGrass,
	...waterSand,
	...mixed,
];

export const PRESETS_BY_BOUNDARY = new Map<BoundaryId, GridPreset[]>();
for (const preset of PRESETS) {
	if (!preset.boundaryId) continue;
	const list = PRESETS_BY_BOUNDARY.get(preset.boundaryId) ?? [];
	list.push(preset);
	PRESETS_BY_BOUNDARY.set(preset.boundaryId, list);
}

export const MIXED_PRESETS = PRESETS.filter((preset) => !preset.boundaryId);
