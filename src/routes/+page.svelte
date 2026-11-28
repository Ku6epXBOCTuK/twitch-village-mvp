<script lang="ts">
	import GameWidget from "#lib/components/game/GameWidget.svelte";
	import { TWITCH_CHANNEL } from "#lib/config/channel.js";
</script>

<GameWidget channel={TWITCH_CHANNEL} />
