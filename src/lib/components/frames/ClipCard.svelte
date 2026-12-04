<script lang="ts">
	import type { Texture } from "pixi.js";
	import AnimationPreview from "./AnimationPreview.svelte";
	import FrameImage from "./FrameImage.svelte";

	interface Props {
		name: string;
		frames: readonly number[];
		textures: Texture[];
		speed: number;
	}

	let { name, frames, textures, speed }: Props = $props();
</script>

<article class="clip">
	<h3>{name}</h3>
	<p class="mono">
		{frames.join(", ")}
		· {speed} кадр/тик ≈ {Math.round(speed * 60)} fps
	</p>
	<div class="strip">
		{#each textures as texture, position (position)}
			<div class="thumb">
				<FrameImage {texture} scale={1} />
				<span class="mono">#{frames[position] ?? position}</span>
			</div>
		{/each}
	</div>
	<AnimationPreview {textures} {frames} {speed} />
</article>

<style>
	.clip {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 14px;
		border: 1px solid var(--debug-border);
		background: var(--debug-panel);
	}

	.clip .mono {
		margin: 0;
	}

	.strip {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}

	.thumb {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
	}
</style>
