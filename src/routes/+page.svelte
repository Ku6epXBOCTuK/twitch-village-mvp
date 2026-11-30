<script lang="ts">
	import GameWidget from "#lib/components/game/GameWidget.svelte";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
</script>

<GameWidget channel={data.channel} />
