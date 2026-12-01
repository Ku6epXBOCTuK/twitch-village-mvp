<script lang="ts">
	import TileGrid from "#lib/components/tiles/TileGrid.svelte";
	import TileImage from "#lib/components/tiles/TileImage.svelte";
	import {
		ATLAS_CELLS,
		autotile,
		borderMask,
		describeMask,
		PRESETS,
		type TerrainGrid,
		TILE_DEFS,
		TILE_REASON_NOTES,
		type TileId,
		type TileReason,
		tileNumber,
	} from "#lib/game/sim/tiles/index.js";
	import "../../lib/styles/debug-page.css";

	const atlasByCell = new Map(
		ATLAS_CELLS.map((tile) => [`${tile.col},${tile.row}`, tile]),
	);
	const atlasPositions = Array.from({ length: 18 }, (_, index) => {
		const col = index % 3;
		const row = Math.floor(index / 3);
		return { col, row, def: atlasByCell.get(`${col},${row}`) };
	});

	const ruleExamples = (
		Object.entries(TILE_REASON_NOTES) as [TileReason, string][]
	).map(([reason, note]) => {
		for (const preset of PRESETS) {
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
			mask: null,
			tile: null,
			invalid: false,
			example: "—",
		};
	});

	let selected = $state<TileId>("pathCornerNW");
	let sandbox = $state<TerrainGrid>(structuredClone(PRESETS[0].grid));
	let brush = $state<"grass" | "path">("path");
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
	<title>Тайлы карты</title>
</svelte:head>

<main class="debug-page">
	<header>
		<div>
			<h1>Конструктор тайлов</h1>
			<p>
				Карта собирается из целых клеток 16×16. Переход рисуется внутри одного
				из двух соседних тайлов.
			</p>
		</div>
		<div class="header-actions">
			<button type="button" onclick={() => (showLabels = !showLabels)}>
				{showLabels ? "Скрыть сетку и номера" : "Показать сетку и номера"}
			</button>
			<a href="/">К игре</a>
		</div>
	</header>

	<section>
		<h2>Атлас, ячейка за ячейкой</h2>
		<p class="hint">
			Path_Tile.png, 3 столбца на 6 строк, каждая ячейка 16×16. Нажми на ячейку,
			чтобы увидеть её крупно. № перед названием это номер тайла в этом списке,
			а ячейка 0,0 означает столбец 0, строка 0.
		</p>
		<div class="atlas-layout">
			<div class="atlas-grid">
				{#each atlasPositions as position (position.row * 3 + position.col)}
					{@const tile = position.def?.id ?? "pathMiddle"}
					<button
						type="button"
						class="atlas-cell"
						class:chosen={selected === tile}
						onclick={() => (selected = tile)}
					>
						<TileImage {tile} scale={3} />
						<span class="tile-badge">№{tileNumber(tile)}</span>
						<span>{position.def?.label ?? "Середина дорожки, дубль"}</span>
						<small>ячейка {position.col},{position.row}</small>
					</button>
				{/each}
			</div>
			<div class="detail">
				<TileImage tile={selected} scale={8} />
				<div>
					<h3>№{tileNumber(selected)} · {TILE_DEFS[selected].label}</h3>
					<p>{TILE_DEFS[selected].role}</p>
					<p class="mono">
						кадр {TILE_DEFS[selected].col},{TILE_DEFS[selected].row}
						· {TILE_DEFS[selected].source}
					</p>
				</div>
			</div>
		</div>
		<div class="middle-row">
			{#each ["grassMiddle", "pathMiddle"] as tile (tile)}
				<button
					type="button"
					class="atlas-cell"
					class:chosen={selected === tile}
					onclick={() => (selected = tile as TileId)}
				>
					<TileImage tile={tile as TileId} scale={3} />
					<span class="tile-badge">№{tileNumber(tile as TileId)}</span>
					<span>{TILE_DEFS[tile as TileId].label}</span>
					<small>отдельный файл 16×16</small>
				</button>
			{/each}
		</div>
	</section>

	<section>
		<h2>Как собирается граница</h2>
		<p class="hint">
			В картах сверху подписаны столбцы, слева строки, а в клетках стоит её
			номер по порядку. Номер тайла указан в подсказке при наведении.
		</p>
		<div class="examples">
			{#each PRESETS.filter(
				(preset) => preset.id !== "empty",
			) as preset, exampleNumber (preset.id)}
				<figure>
					<TileGrid grid={preset.grid} scale={2} {showLabels} />
					<figcaption>
						Пример {exampleNumber + 1}: {preset.name}
						{#if preset.id === "corridor"}
							<span class="bad">непредставимо атласом</span>
						{/if}
					</figcaption>
				</figure>
			{/each}
		</div>
		<p class="hint">
			В пятне дорожки переход лежит в дорожном тайле, а внешний угол на
			диагональном стыке с травой лежит в дорожной клетке. На углах травяной
			области в дорожке переход лежит в травяном тайле из нижнего пятна, а
			соседние дорожные клетки остаются серединой. Красная штриховка означает,
			что подходящего тайла нет.
		</p>
	</section>

	<section>
		<h2>Правила выбора тайла</h2>
		<p class="hint">
			Маска — стороны противоположного типа вокруг клетки: С=1, В=2, Ю=4, З=8.
			Строки собраны из результатов autotile на примерах карт; колонка «Пример»
			указывает клетку.
		</p>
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
											· {TILE_DEFS[rule.tile].label}</span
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
		<p class="hint">
			Угол травы, окружённой дорожкой, берётся из нижнего пятна, по сторонам
			самой травы: grassCornerSE, SW, NE или NW. Соседние дорожные клетки
			остаются серединой, переход рисует травяный тайл. Трава снаружи пятна
			дорожки остаётся серединой, переход рисует дорожный тайл.
		</p>
	</section>

	<section>
		<h2>Песочница</h2>
		<p class="hint">
			Клик или протяжка переключает клетки. Автотайлер считается сразу.
		</p>
		<div class="toolbar">
			<div class="group" role="group" aria-label="Кисть">
				{#each ["grass", "path"] as kind (kind)}
					<button
						type="button"
						class:active={brush === kind}
						onclick={() => (brush = kind as "grass" | "path")}
					>
						{kind === "grass" ? "Трава" : "Дорожка"}
					</button>
				{/each}
			</div>
			<div class="group" role="group" aria-label="Примеры">
				{#each PRESETS as preset, presetNumber (preset.id)}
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
							· {TILE_DEFS[selectedTile.tile].label}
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
	.atlas-grid {
		display: grid;
		grid-template-columns: repeat(3, max-content);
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
