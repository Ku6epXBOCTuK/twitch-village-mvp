<script lang="ts">
	import { getTileVisual } from "#lib/game/index.js";
	import { TILE_SIZE, type TileId } from "#lib/game/sim/tiles/index.js";
	import { asset } from "$app/paths";

	interface Props {
		tile: TileId;
		scale?: number;
		class?: string;
	}

	let { tile, scale = 1, class: className = "" }: Props = $props();

	const visual = $derived(getTileVisual(tile));
	const style = $derived(
		`width: ${TILE_SIZE * scale}px; height: ${TILE_SIZE * scale}px; ` +
			`background-image: url("${asset(visual.image)}"); ` +
			`background-size: ${visual.sheetWidth * scale}px ${visual.sheetHeight * scale}px; ` +
			`background-position: -${visual.col * TILE_SIZE * scale}px -${visual.row * TILE_SIZE * scale}px;`,
	);
</script>

<div class={`tile ${className}`} {style}></div>

<style>
	.tile {
		flex: none;
		image-rendering: pixelated;
	}
</style>
