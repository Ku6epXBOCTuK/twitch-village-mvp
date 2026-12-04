<script lang="ts">
	import type { Texture } from "pixi.js";
	import FrameImage from "./FrameImage.svelte";
	import SheetGrid from "./SheetGrid.svelte";

	interface Props {
		textures: readonly Texture[];
		clip?: readonly number[];
		scale?: number;
	}

	let { textures, clip = [], scale = 2 }: Props = $props();
	let selected = $state<number | null>(null);

	const selectedTexture = $derived(
		selected === null || selected >= textures.length
			? undefined
			: textures[selected],
	);
</script>

<div class="atlas-layout">
	<SheetGrid
		{textures}
		{scale}
		{clip}
		{selected}
		onselect={(index) => (selected = index)}
	/>
	<div class="detail">
		{#if selectedTexture}
			<FrameImage texture={selectedTexture} scale={4} />
			<div>
				<h3>Кадр {selected}</h3>
			</div>
		{:else}
			<p class="hint">Выбери кадр, чтобы увидеть его крупно.</p>
		{/if}
	</div>
</div>
