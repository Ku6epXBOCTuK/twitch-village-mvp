<script lang="ts">
	import { getTileDef, TILE_SIZE } from "#lib/game/sim/tiles/index.js";
	import { asset } from "$app/paths";

	interface Props {
		tile: string;
		scale?: number;
		class?: string;
	}

	let { tile, scale = 1, class: className = "" }: Props = $props();

	const def = $derived(getTileDef(tile));
	const style = $derived(
		`width: ${TILE_SIZE * scale}px; height: ${TILE_SIZE * scale}px; ` +
			`background-image: url("${asset(def.image as never)}"); ` +
			`background-size: ${def.sheetWidth * scale}px ${def.sheetHeight * scale}px; ` +
			`background-position: -${def.col * TILE_SIZE * scale}px -${def.row * TILE_SIZE * scale}px;`,
	);
</script>

<div class={`tile ${className}`} {style}></div>

<style>
	.tile {
		flex: none;
		image-rendering: pixelated;
	}
</style>
