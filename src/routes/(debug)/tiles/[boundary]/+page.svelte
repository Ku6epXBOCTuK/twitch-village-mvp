<script lang="ts">
	import { SvelteMap } from "svelte/reactivity";
	import TileGrid from "#lib/components/tiles/TileGrid.svelte";
	import TileImage from "#lib/components/tiles/TileImage.svelte";
	import TileSandbox from "#lib/components/tiles/TileSandbox.svelte";
	import { getBoundaryVisual, getTileVisual } from "#lib/game/index.js";
	import {
		autotile,
		BOUNDARY_BY_ID,
		borderMask,
		describeMask,
		getTileDef,
		middleTile,
		PRESETS_BY_BOUNDARY,
		TILE_DEFS,
		TILE_REASON_NOTES,
		TILE_SIZE,
		type TileId,
		type TileReason,
		tileId,
		tileNumber,
	} from "#lib/game/sim/tiles/index.js";
	import { invariant } from "#lib/invariant.js";
	import "#lib/styles/debug-page.css";

	let { data } = $props();

	let selected = $state<TileId | null>(null);

	const boundary = $derived.by(() => {
		const found = BOUNDARY_BY_ID.get(data.boundaryId);
		invariant(found, "unknown boundary");
		return found;
	});
	const presets = $derived(PRESETS_BY_BOUNDARY.get(boundary.id) ?? []);
	const effectiveSelected = $derived(selected ?? middleTile(boundary.inner));

	const boundaryVisual = $derived(getBoundaryVisual(boundary.id));
	const atlasCols = $derived(boundaryVisual.width / TILE_SIZE);
	const atlasRows = $derived(boundaryVisual.height / TILE_SIZE);

	const atlasPositions = $derived.by(() => {
		const byPos = new SvelteMap<string, TileId>();
		for (const [role, pos] of Object.entries(boundaryVisual.roles)) {
			byPos.set(
				`${pos.col},${pos.row}`,
				tileId(boundary.id, role as Parameters<typeof tileId>[1]),
			);
		}
		return Array.from({ length: atlasCols * atlasRows }, (_, index) => {
			const col = index % atlasCols;
			const row = Math.floor(index / atlasCols);
			return { col, row, tileId: byPos.get(`${col},${row}`) };
		});
	});

	const middleTiles = $derived([
		middleTile(boundary.outer),
		middleTile(boundary.inner),
	]);

	const ruleExamples = $derived.by(() => {
		return (Object.entries(TILE_REASON_NOTES) as [TileReason, string][]).map(
			([reason, note]) => {
				for (const preset of presets) {
					const tiles = autotile(preset.grid);
					const cell = tiles.findIndex((tile) => tile.reason === reason);
					if (cell < 0) continue;
					return {
						reason,
						note,
						mask: borderMask(preset.grid, cell),
						tile: tiles[cell].tile,
						invalid: tiles[cell].invalid,
						example: `${preset.name}, клетка ${cell + 1}`,
					};
				}
				return {
					reason,
					note,
					mask: null as number | null,
					tile: null as TileId | null,
					invalid: false,
					example: "—",
				};
			},
		);
	});
</script>

<svelte:head>
	<title>Тайлы: {boundary.label}</title>
</svelte:head>

<main class="debug-page">
	<header>
		<div>
			<h1>{boundary.label}</h1>
			<p>
				Граница {boundary.outer} / {boundary.inner}. Клетки 16×16, переход
				рисуется внутри тайла.
			</p>
		</div>
		<div class="header-actions">
			<a href="/tiles">К границам</a>
			<a href="/">К игре</a>
		</div>
	</header>

	<section>
		<h2>Атлас</h2>
		<div class="atlas-layout">
			<div
				class="atlas-grid"
				style={`grid-template-columns: repeat(${atlasCols}, max-content);`}
			>
				{#each atlasPositions as position (position.row * atlasCols +
					position.col)}
					{#if position.tileId}
						{@const def = getTileDef(position.tileId)}
						<button
							type="button"
							class="atlas-cell"
							class:chosen={effectiveSelected === position.tileId}
							onclick={() => (selected = position.tileId!)}
						>
							<TileImage tile={position.tileId} scale={3} />
							<span class="tile-badge">№{tileNumber(position.tileId)}</span>
							<span>{def.label}</span>
							<small>ячейка {position.col},{position.row}</small>
						</button>
					{:else}
						<div class="atlas-cell empty">
							<small>{position.col},{position.row}</small>
						</div>
					{/if}
				{/each}
			</div>
			{#if effectiveSelected && TILE_DEFS.has(effectiveSelected)}
				{@const def = getTileDef(effectiveSelected)}
				{@const visual = getTileVisual(effectiveSelected)}
				<div class="detail">
					<TileImage tile={effectiveSelected} scale={8} />
					<div>
						<h3>№{tileNumber(effectiveSelected)} · {def.label}</h3>
						<p class="mono">кадр {visual.col},{visual.row} · {visual.image}</p>
					</div>
				</div>
			{/if}
		</div>
		<div class="middle-row">
			{#each middleTiles as tile (tile)}
				{@const def = getTileDef(tile)}
				<button
					type="button"
					class="atlas-cell"
					class:chosen={effectiveSelected === tile}
					onclick={() => (selected = tile)}
				>
					<TileImage {tile} scale={3} />
					<span class="tile-badge">№{tileNumber(tile)}</span>
					<span>{def.label}</span>
					<small>отдельный файл 16×16</small>
				</button>
			{/each}
		</div>
	</section>

	<section>
		<h2>Примеры</h2>
		<div class="examples">
			{#each presets.filter(
				(p) => !p.id.endsWith("-empty"),
			) as preset, i (preset.id)}
				<figure>
					<TileGrid grid={preset.grid} scale={2} />
					<figcaption>
						Пример {i + 1}: {preset.name}
						{#if preset.id.endsWith("-corridor")}
							<span class="bad">непредставимо атласом</span>
						{/if}
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>

	<section>
		<h2>Правила выбора тайла</h2>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Правило</th>
						<th>Маска</th>
						<th>Тайл</th>
						<th>Пример</th>
						<th>Почему</th>
					</tr>
				</thead>
				<tbody>
					{#each ruleExamples as rule (rule.reason)}
						<tr class:bad={rule.invalid}>
							<td class="mono">{rule.reason}</td>
							<td class="mono">
								{rule.mask === null
									? "—"
									: `${rule.mask} · ${describeMask(rule.mask)}`}
							</td>
							<td>
								{#if rule.invalid}
									<span class="bad">нет тайла</span>
								{:else if rule.tile}
									<div class="rule-tile">
										<TileImage tile={rule.tile} scale={2} />
										<span
											>№{tileNumber(rule.tile)}
											· {getTileDef(rule.tile).label}</span
										>
									</div>
								{:else}
									<span class="bad">нет примера</span>
								{/if}
							</td>
							<td>{rule.example}</td>
							<td>{rule.note}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section>
		<h2>Песочница</h2>
		{#key data.boundaryId}
			<TileSandbox
				config={{
					brushes: [boundary.outer, boundary.inner],
					presets,
					initialBrush: boundary.inner,
					initialPresetId: presets[0].id,
				}}
			/>
		{/key}
	</section>
</main>

<style>
	.atlas-grid {
		display: grid;
		gap: 6px;
	}
	.atlas-cell {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
		width: 132px;
		padding: 6px;
		background: var(--debug-panel);
		border: 1px solid var(--debug-border);
		color: var(--debug-text);
		text-align: left;
		cursor: pointer;
		font: inherit;
		font-size: 11px;
		line-height: 1.3;
	}
	.atlas-cell.chosen {
		border-color: var(--debug-accent);
		background: #263126;
	}
	.atlas-cell.empty {
		cursor: default;
		opacity: 0.35;
	}
	.atlas-cell small {
		color: #93a391;
	}
	.tile-badge {
		position: absolute;
		top: 6px;
		left: 6px;
		padding: 0 3px;
		background: rgb(0 0 0 / 70%);
		color: var(--debug-text);
		font-size: 10px;
		line-height: 14px;
	}
	.middle-row {
		display: flex;
		gap: 6px;
		margin-top: 12px;
	}
	.examples {
		display: flex;
		gap: 20px;
		flex-wrap: wrap;
	}
</style>
