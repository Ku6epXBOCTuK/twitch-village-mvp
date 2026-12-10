<script lang="ts">
	import { onMount } from "svelte";
	import { PLAYER_SHEET } from "#lib/assets/sheets.js";
	import DebugHeader from "#lib/components/debug/DebugHeader.svelte";
	import ClipCard from "#lib/components/frames/ClipCard.svelte";
	import FrameClipPanel from "#lib/components/frames/FrameClipPanel.svelte";
	import FrameNav from "#lib/components/frames/FrameNav.svelte";
	import {
		loadPlayerTextures,
		PLAYER_ANIMATION_SPEED,
	} from "#lib/game/index.js";
	import "#lib/styles/debug-page.css";

	type PlayerTextures = Awaited<ReturnType<typeof loadPlayerTextures>>["side"];

	const idleFrames = PLAYER_SHEET.clips.idle;
	const walkFrames = PLAYER_SHEET.clips.walk;
	const atlasClip = [
		...idleFrames.map((_, index) => index),
		...walkFrames.map((_, index) => idleFrames.length + index),
	];

	let textures = $state<PlayerTextures | null>(null);

	onMount(() => {
		let cancelled = false;
		(async () => {
			const loaded = await loadPlayerTextures();
			if (!cancelled) textures = loaded.side;
		})();
		return () => {
			cancelled = true;
		};
	});

	const atlasTextures = $derived(
		textures ? [...textures.idle, ...textures.walk] : [],
	);
	const clips = $derived(
		textures
			? [
					{
						name: "idle",
						frames: idleFrames,
						textures: textures.idle,
						speed: PLAYER_ANIMATION_SPEED,
					},
					{
						name: "walk",
						frames: walkFrames,
						textures: textures.walk,
						speed: PLAYER_ANIMATION_SPEED,
					},
				]
			: [],
	);
</script>

<svelte:head>
	<title>Кадры игрока</title>
</svelte:head>

<main class="debug-page">
	<DebugHeader
		title="Кадры игрока"
		description="Боковые клипы idle и walk. Кадры идут вправо; при движении влево спрайт зеркалится."
	/>

	<FrameNav current="player" />

	{#if !textures}
		<p class="hint">Загрузка спрайтов…</p>
	{:else}
		<section>
			<h2>Атлас</h2>
			<p class="hint">
				Зелёная рамка означает, что кадр входит в один из клипов.
			</p>
			<FrameClipPanel textures={atlasTextures} clip={atlasClip} />
		</section>

		<section>
			<h2>Клипы</h2>
			<div class="clips">
				{#each clips as clip (clip.name)}
					<ClipCard
						name={clip.name}
						frames={clip.frames}
						textures={clip.textures}
						speed={clip.speed}
					/>
				{/each}
			</div>
		</section>
	{/if}
</main>

<style>
	.clips {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
		gap: 16px;
	}
</style>
