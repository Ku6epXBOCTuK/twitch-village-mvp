<script lang="ts">
	import { untrack } from "svelte";
	import {
		autotile,
		getTileDef,
		type TerrainGrid,
		type TerrainId,
		tileNumber,
	} from "#lib/game/sim/tiles/index.js";
	import { invariant } from "#lib/invariant.js";
	import type { SandboxConfig } from "./sandbox-config.js";
	import TileGrid from "./TileGrid.svelte";
	import TileImage from "./TileImage.svelte";

	interface Props {
		config: SandboxConfig;
	}

	let { config }: Props = $props();

	const initial = untrack(() => {
		invariant(
			config.brushes.includes(config.initialBrush),
			"sandbox brush is not available",
		);
		const preset = config.presets.find(
			(item) => item.id === config.initialPresetId,
		);
		invariant(preset, "sandbox preset is not available");
		return {
			grid: structuredClone(preset.grid),
			brush: config.initialBrush,
		};
	});

	let sandbox = $state<TerrainGrid>(initial.grid);
	let brush = $state<TerrainId>(initial.brush);
	let selectedCell = $state<number | null>(null);

	const sandboxTiles = $derived(autotile(sandbox));
	const invalidCount = $derived(
		sandboxTiles.filter((tile) => tile.invalid).length,
	);
	const selectedTile = $derived(
		selectedCell === null ? null : sandboxTiles[selectedCell],
	);

	function paint(index: number) {
		sandbox.cells[index] = brush;
		selectedCell = index;
	}

	function loadPreset(id: string) {
		const preset = config.presets.find((item) => item.id === id);
		invariant(preset, "sandbox preset is not available");
		sandbox = structuredClone(preset.grid);
		selectedCell = null;
	}
</script>

<div class="toolbar">
	<div class="group" role="group" aria-label="Кисть">
		{#each config.brushes as kind (kind)}
			<button
				type="button"
				class:active={brush === kind}
				onclick={() => (brush = kind)}
			>
				{kind}
			</button>
		{/each}
	</div>
	<div class="group" role="group" aria-label="Примеры">
		{#each config.presets as preset, presetNumber (preset.id)}
			<button type="button" onclick={() => loadPreset(preset.id)}>
				{presetNumber + 1}. {preset.name}
			</button>
		{/each}
	</div>
	<span class="counter" class:bad={invalidCount > 0}>
		{invalidCount === 0
			? "все клетки имеют тайл"
			: `${invalidCount} клеток без тайла`}
	</span>
</div>
<div class="sandbox">
	<TileGrid grid={sandbox} scale={2} selected={selectedCell} onpaint={paint} />
	<div class="detail">
		{#if selectedTile && selectedCell !== null}
			<TileImage tile={selectedTile.tile} scale={8} />
			<div>
				<h3>
					№{tileNumber(selectedTile.tile)}
					· {getTileDef(selectedTile.tile).label}
				</h3>
				<p class="mono">
					клетка №{selectedCell + 1}
					· столбец {selectedCell % sandbox.width} · строка
					{Math.floor(selectedCell / sandbox.width)}
				</p>
				{#if selectedTile.invalid}
					<p class="bad">Для этой формы тайла нет</p>
				{/if}
			</div>
		{:else}
			<p class="hint">Выбери клетку, чтобы увидеть её тайл.</p>
		{/if}
	</div>
</div>

<style>
	.toolbar {
		display: flex;
		gap: 16px;
		align-items: center;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}
	.group {
		display: flex;
		gap: 4px;
		flex-wrap: wrap;
	}
	.group button {
		padding: 7px 10px;
		background: var(--debug-panel);
		border: 1px solid var(--debug-border);
		color: var(--debug-text);
		cursor: pointer;
		font: inherit;
		font-size: 12px;
	}
	.group button.active {
		border-color: var(--debug-accent);
		background: #263126;
	}
	.counter {
		font-size: 13px;
		color: #a7d9a7;
	}
</style>
