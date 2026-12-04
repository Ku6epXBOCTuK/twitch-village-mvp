<script lang="ts">
	import type { Texture } from "pixi.js";
	import { PLAYER_SHEET } from "#lib/assets/sheets.js";
	import FrameImage from "./FrameImage.svelte";

	interface Props {
		textures: readonly Texture[];
		used?: readonly number[];
		selected?: number | null;
		onselect?: (index: number) => void;
	}

	let { textures, used = [], selected = null, onselect }: Props = $props();

	const columns = PLAYER_SHEET.columns;
	const rows = Array.from({ length: PLAYER_SHEET.rows }, (_, row) => row);
	const cols = Array.from({ length: columns }, (_, col) => col);
	const usedSet = $derived(new Set(used));
</script>

<div class="sheet">
	<div class="grid head">
		<span></span>
		{#each cols as col (col)}
			<span class="mono col-label">{col}</span>
		{/each}
	</div>
	{#each rows as row (row)}
		<div class="grid">
			<span class="mono row-label">{row}</span>
			{#each cols as col (col)}
				{@const index = row * columns + col}
				{#if textures[index]}
					<button
						type="button"
						class="cell"
						class:used={usedSet.has(index)}
						class:chosen={selected === index}
						aria-label={`Кадр ${index}, строка ${row}, столбец ${col}`}
						onclick={() => onselect?.(index)}
					>
						<FrameImage texture={textures[index]} scale={1} />
						<span class="number mono">{index}</span>
					</button>
				{/if}
			{/each}
		</div>
	{/each}
</div>

<style>
	.sheet {
		display: flex;
		flex-direction: column;
		gap: 2px;
		width: max-content;
	}

	.grid {
		display: grid;
		grid-template-columns: 28px repeat(6, max-content);
		gap: 2px;
		align-items: start;
	}

	.head .col-label {
		padding-left: 4px;
	}

	.row-label,
	.col-label {
		color: var(--debug-muted);
		font-size: 11px;
		line-height: 64px;
	}

	.row-label {
		text-align: right;
		padding-right: 6px;
	}

	.cell {
		position: relative;
		padding: 0;
		border: 1px solid #354034;
		background: #000;
		cursor: pointer;
		line-height: 0;
	}

	.cell:hover {
		border-color: #9ecb9e;
	}

	.cell.chosen {
		border-color: #e6ece5;
		box-shadow: 0 0 0 1px #e6ece5;
	}

	.cell.used {
		outline: 2px solid #a7d9a7;
		outline-offset: -2px;
	}

	.number {
		position: absolute;
		top: 0;
		left: 0;
		padding: 0 2px;
		background: rgb(0 0 0 / 75%);
		color: #e6ece5;
		font-size: 9px;
		line-height: 12px;
	}
</style>
