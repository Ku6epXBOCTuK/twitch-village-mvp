<script lang="ts">
	import { onMount } from "svelte";
	import { PLACE_VISUALS, VISUAL_IDS } from "#lib/assets/visuals.js";
	import DebugHeader from "#lib/components/debug/DebugHeader.svelte";
	import FrameImage from "#lib/components/frames/FrameImage.svelte";
	import type { PlaceKind } from "#lib/domain/catalog.js";
	import { loadVisuals } from "#lib/game/index.js";
	import "#lib/styles/debug-page.css";

	const LABELS: Record<PlaceKind, string> = {
		tree: "Дерево",
		quarry: "Руда",
		bed: "Грядка",
		fishing_spot: "Мост",
		well: "Колодец",
		river: "Река",
		campfire: "Костёр",
		kitchen: "Печка",
	};

	let visuals = $state<Awaited<ReturnType<typeof loadVisuals>> | null>(null);

	onMount(() => {
		let cancelled = false;
		(async () => {
			const loaded = await loadVisuals();
			if (!cancelled) visuals = loaded;
		})();
		return () => {
			cancelled = true;
		};
	});

	const places = $derived.by(() => {
		const loaded = visuals;
		if (!loaded) return [];
		return VISUAL_IDS.map((id) => ({
			id,
			label: LABELS[id],
			frames: PLACE_VISUALS[id].frames.map((frame, index) => ({
				spec: frame,
				texture: loaded.summer[id][index].texture,
			})),
		}));
	});
</script>

<svelte:head>
	<title>Ассеты мест</title>
</svelte:head>

<main class="debug-page">
	<DebugHeader
		title="Ассеты мест"
		description="Все спрайты используемых мест. Кадры увеличены в 4 раза, под ними указаны файл и прямоугольник вырезки."
	/>

	{#if !visuals}
		<p class="hint">Загрузка спрайтов…</p>
	{:else}
		{#each places as place (place.id)}
			<section class="place">
				<h2>{place.label} <span class="mono">{place.id}</span></h2>
				{#if place.frames.length === 0}
					<p class="hint">У этого места нет статичного кадра.</p>
				{:else}
					<div class="frames">
						{#each place.frames as frame, index (index)}
							<figure>
								<FrameImage texture={frame.texture} scale={4} />
								<figcaption>
									<span class="mono">кадр {index}</span>
									<span class="mono">{frame.spec.path}</span>
									{#if "width" in frame.spec}
										<span class="mono">
											x {frame.spec.x}, y {frame.spec.y}, {frame.spec.width}
											x {frame.spec.height}
										</span>
									{:else}
										<span class="hint">без вырезки</span>
									{/if}
								</figcaption>
							</figure>
						{/each}
					</div>
				{/if}
			</section>
		{/each}
	{/if}
</main>

<style>
	.place {
		padding-top: 24px;
		border-top: 1px solid var(--debug-border);
	}

	.frames {
		display: flex;
		gap: 16px;
		align-items: flex-start;
		flex-wrap: wrap;
	}
</style>
