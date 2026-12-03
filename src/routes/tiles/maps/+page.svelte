<script lang="ts">
	import TileGrid from "#lib/components/tiles/TileGrid.svelte";
	import TileImage from "#lib/components/tiles/TileImage.svelte";
	import {
		MIXED_PRESETS,
		PRESETS,
		autotile,
		getTileDef,
		tileNumber,
		type TerrainGrid,
	} from "#lib/game/sim/tiles/index.js";
	import "../../../lib/styles/debug-page.css";

	const brushes = ["grass", "sand", "water"] as const;
	type Brush = (typeof brushes)[number];

	let sandbox = $state<TerrainGrid>(
		structuredClone(
			MIXED_PRESETS[0]?.grid ?? {
				width: 12,
				height: 8,
				cells: Array(96).fill("grass"),
			},
		),
	);
	let brush = $state<Brush>("water");
	let selectedCell = $state<number | null>(null);
	let showLabels = $state(true);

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
		const preset = PRESETS.find((item) => item.id === id);
		if (!preset) return;
		sandbox = structuredClone(preset.grid);
		selectedCell = null;
	}
</script>

<svelte:head>
	<title>Карты и островки</title>
</svelte:head>

<main class="debug-page">
	<header>
		<div>
			<h1>Карты и островки</h1>
			<p>Смешанные террейны: grass, sand, water.</p>
		</div>
		<div class="header-actions">
			<a href="/tiles">К границам</a>
			<a href="/">К игре</a>
		</div>
	</header>

	<section>
		<h2>Примеры</h2>
		<div class="examples">
			{#each MIXED_PRESETS as preset (preset.id)}
				<figure>
					<TileGrid grid={preset.grid} scale={2} {showLabels} />
					<figcaption>{preset.name}</figcaption>
				</figure>
			{/each}
		</div>
	</section>

	<section>
		<h2>Песочница</h2>
		<div class="toolbar">
			<div class="group" role="group" aria-label="Кисть">
				{#each brushes as kind (kind)}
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
				{#each PRESETS as preset, i (preset.id)}
					<button type="button" onclick={() => loadPreset(preset.id)}>
						{i + 1}. {preset.name}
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
			<TileGrid
				grid={sandbox}
				scale={2}
				selected={selectedCell}
				onpaint={paint}
				{showLabels}
			/>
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
	</section>
</main>

<style>
	.examples {
		display: flex;
		gap: 20px;
		flex-wrap: wrap;
	}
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
