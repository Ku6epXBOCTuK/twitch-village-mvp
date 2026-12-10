<script lang="ts">
	import DebugHeader from "#lib/components/debug/DebugHeader.svelte";
	import TileGrid from "#lib/components/tiles/TileGrid.svelte";
	import TileSandbox from "#lib/components/tiles/TileSandbox.svelte";
	import {
		MIXED_PRESETS,
		PRESETS,
		TERRAIN_IDS,
	} from "#lib/game/sim/tiles/index.js";
	import "#lib/styles/debug-page.css";
</script>

<svelte:head>
	<title>Карты и островки</title>
</svelte:head>

<main class="debug-page">
	<DebugHeader
		title="Карты и островки"
		description="Смешанные террейны: grass, sand, water."
	/>

	<section>
		<h2>Примеры</h2>
		<div class="examples">
			{#each MIXED_PRESETS as preset (preset.id)}
				<figure>
					<TileGrid grid={preset.grid} scale={2} />
					<figcaption>{preset.name}</figcaption>
				</figure>
			{/each}
		</div>
	</section>

	<section>
		<h2>Песочница</h2>
		<TileSandbox
			config={{
				brushes: TERRAIN_IDS,
				presets: PRESETS,
				initialBrush: "water",
				initialPresetId: MIXED_PRESETS[0].id,
			}}
		/>
	</section>
</main>

<style>
	.examples {
		display: flex;
		gap: 20px;
		flex-wrap: wrap;
	}
</style>
