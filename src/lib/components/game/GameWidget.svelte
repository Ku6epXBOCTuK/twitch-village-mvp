<script lang="ts">
	import { onMount } from "svelte";
	import { startChatFlow } from "#lib/chat/flow.js";
	import type { Season } from "#lib/domain/season.js";
	import { RemoteGameStateAdapter } from "#lib/features/persistence/remote-game-state-adapter.js";
	import {
		createGameSession,
		createPixiApp,
		type GameSession,
		loadAssets,
		parseSettings,
	} from "#lib/game/index.js";
	import { describeError, logger } from "#lib/logger.js";
	import { page } from "$app/state";
	import PixiOverlay from "./PixiOverlay.svelte";
	import WinterGarland from "./WinterGarland.svelte";

	const settings = parseSettings(page.url.searchParams);
	const mode =
		page.url.searchParams.get("mode") === "active" ? "active" : "background";
	const startupAbort = new AbortController();
	let session: GameSession | undefined;
	let season = $state<Season>("summer");

	onMount(() => {
		document.documentElement.classList.add("game-page");
		document.body.classList.add("game-page");
		const onKeydown = (event: KeyboardEvent) => {
			if (event.key !== "F2") return;
			event.preventDefault();
			session?.toggleMode();
		};
		window.addEventListener("keydown", onKeydown);
		return () => {
			window.removeEventListener("keydown", onKeydown);
			startupAbort.abort();
			session?.[Symbol.dispose]();
			session = undefined;
			document.documentElement.classList.remove("game-page");
			document.body.classList.remove("game-page");
		};
	});

	async function mountSession(canvas: HTMLCanvasElement) {
		try {
			const created = await createGameSession(
				{
					canvas,
					settings,
					mode,
					stateStorage: new RemoteGameStateAdapter(),
					createApp: createPixiApp,
					loadAssets,
					connectChat: (commands) => {
						const stop = startChatFlow(() => commands);
						return { [Symbol.dispose]: stop };
					},
					onSeason: (next) => {
						season = next;
					},
				},
				startupAbort.signal,
			);
			if (startupAbort.signal.aborted) {
				created[Symbol.dispose]();
				return;
			}
			session = created;
		} catch (error) {
			if (startupAbort.signal.aborted) return;
			logger.error("[game] failed to start", describeError(error));
		}
	}

	function pixiOverlayReady(canvas: HTMLCanvasElement) {
		void mountSession(canvas);
	}
</script>

<PixiOverlay onReady={pixiOverlayReady} />
{#if season === "winter"}
	<WinterGarland />
{/if}
