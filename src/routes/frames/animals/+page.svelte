<script lang="ts">
	import { onMount } from "svelte";
	import { ANIMAL_FRAMES } from "#lib/assets/sheets.js";
	import ClipCard from "#lib/components/frames/ClipCard.svelte";
	import FrameClipPanel from "#lib/components/frames/FrameClipPanel.svelte";
	import FrameNav from "#lib/components/frames/FrameNav.svelte";
	import { loadAnimals } from "#lib/game/render/assets.js";
	import {
		ANIMAL_ANIMATION_SPEED,
		ANIMAL_KINDS,
	} from "#lib/game/sim/animals.js";
	import "../../../lib/styles/debug-page.css";

	type Animals = Awaited<ReturnType<typeof loadAnimals>>;
	const animalFrames = Array.from({ length: ANIMAL_FRAMES.count }, (_, i) => i);

	let animals = $state<Animals | null>(null);

	onMount(() => {
		let cancelled = false;
		(async () => {
			const loaded = await loadAnimals();
			if (!cancelled) animals = loaded;
		})();
		return () => {
			cancelled = true;
		};
	});

	const entries = $derived.by(() => {
		const loaded = animals;
		if (!loaded) return [];
		return ANIMAL_KINDS.map((kind) => ({ kind, textures: loaded[kind] }));
	});
</script>

<svelte:head>
	<title>Кадры животных</title>
</svelte:head>

<main class="debug-page">
	<header>
		<div>
			<h1>Кадры животных</h1>
			<p>Анимации животных по видам.</p>
		</div>
		<div class="header-actions">
			<a href="/">К игре</a>
			<a href="/tiles">К тайлам</a>
		</div>
	</header>

	<FrameNav current="animals" />

	{#if !animals}
		<p class="hint">Загрузка спрайтов…</p>
	{:else}
		{#each entries as entry (entry.kind)}
			<section class="animal-group">
				<h2>{entry.kind}</h2>
				<FrameClipPanel textures={entry.textures} clip={animalFrames} />
				<div class="clip-card">
					<ClipCard
						name={entry.kind}
						frames={animalFrames}
						textures={entry.textures}
						speed={ANIMAL_ANIMATION_SPEED}
					/>
				</div>
			</section>
		{/each}
	{/if}
</main>

<style>
	.animal-group {
		padding-top: 24px;
		border-top: 1px solid var(--debug-border);
	}

	.clip-card {
		max-width: 620px;
		margin-top: 20px;
	}
</style>
