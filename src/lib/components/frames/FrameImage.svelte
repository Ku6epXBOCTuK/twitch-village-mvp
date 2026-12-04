<script lang="ts">
	import type { Texture } from "pixi.js";
	import { frameToDataUrl } from "#lib/game/render/framePreview.js";

	interface Props {
		texture: Texture;
		scale?: number;
	}

	let { texture, scale = 1 }: Props = $props();

	const src = $derived(frameToDataUrl(texture, scale));
</script>

<img class="frame" {src} alt="Кадр анимации" />

<style>
	.frame {
		display: block;
		width: auto;
		height: auto;
		image-rendering: pixelated;
	}
</style>
