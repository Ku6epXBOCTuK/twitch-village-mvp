import type { GridPreset, TerrainId } from "#lib/game/sim/tiles/index.js";

export interface SandboxConfig {
	brushes: readonly TerrainId[];
	presets: readonly GridPreset[];
	initialBrush: TerrainId;
	initialPresetId: GridPreset["id"];
}
