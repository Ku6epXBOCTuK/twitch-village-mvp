<script lang="ts">
	import TileGrid from "#lib/components/tiles/TileGrid.svelte";
	import { BOUNDARIES, MIXED_PRESETS } from "#lib/game/sim/tiles/index.js";
	import "../../lib/styles/debug-page.css";
</script>

<svelte:head>
	<title>Тайлы карты</title>
</svelte:head>

<main class="debug-page">
	<header>
		<div>
			<h1>Тайлы и границы</h1>
			<p>Границы террейнов, автотайлинг и карты с островками.</p>
		</div>
		<div class="header-actions">
			<a href="/">К игре</a>
		</div>
	</header>

	<section>
		<h2>Границы</h2>
		<div class="links">
			{#each BOUNDARIES as boundary (boundary.id)}
				<a class="card" href={`/tiles/${boundary.id}`}>
					<strong>{boundary.label}</strong>
					<span class="mono">{boundary.inner} / {boundary.outer}</span>
				</a>
			{/each}
		</div>
	</section>

	<section>
		<h2>Карты</h2>
		<div class="links">
			<a class="card" href="/tiles/maps">
				<strong>Островки и смешанные террейны</strong>
				<span class="mono">grass / sand / water</span>
			</a>
		</div>
		<div class="examples">
			{#each MIXED_PRESETS as preset (preset.id)}
				<figure>
					<TileGrid grid={preset.grid} scale={2} />
					<figcaption>{preset.name}</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</main>

<style>
	.links {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 14px 16px;
		border: 1px solid var(--debug-border);
		background: var(--debug-panel);
		color: var(--debug-text);
		text-decoration: none;
		min-width: 180px;
	}
	.card:hover {
		border-color: var(--debug-accent);
		background: #263126;
	}
	.examples {
		display: flex;
		gap: 20px;
		flex-wrap: wrap;
	}
</style>
