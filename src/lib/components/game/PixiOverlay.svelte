<script lang="ts">
	import { onMount } from "svelte";

	interface Props {
		onReady?: (canvas: HTMLCanvasElement) => void;
	}

	let { onReady }: Props = $props();

	let canvas: HTMLCanvasElement;

	onMount(() => {
		onReady?.(canvas);
	});
</script>

<div class="overlay">
	<canvas bind:this={canvas}></canvas>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		width: 100vw;
		height: 100vh;
		overflow: hidden;
		background: transparent;
	}
	canvas {
		display: block;
	}
</style>
