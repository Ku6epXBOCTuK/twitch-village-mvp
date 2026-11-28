<script lang="ts">
	import { onMount } from "svelte";
	import { startChatFlow } from "#lib/chat/flow.js";
	import { RemoteStorageAdapter } from "#lib/features/persistence/remote-adapter.js";
	import { loadAssets } from "#lib/game/assets.js";
	import {
		createGameSession,
		createPixiApp,
		type GameSession,
	} from "#lib/game/session.js";
	import { parseSettings } from "#lib/game/settings.js";
	import { logger } from "#lib/logger.js";
	import { page } from "$app/state";
	import PixiOverlay from "./PixiOverlay.svelte";

	interface Props {
		channel: string;
	}

	let { channel }: Props = $props();

	const settings = parseSettings(page.url.searchParams);
	const lifecycle = new AbortController();
	let session: GameSession | undefined;

	onMount(() => {
		document.documentElement.classList.add("game-page");
		document.body.classList.add("game-page");
		return () => {
			lifecycle.abort();
			session?.[Symbol.dispose]();
			session = undefined;
			document.documentElement.classList.remove("game-page");
			document.body.classList.remove("game-page");
		};
	});

	function pixiOverlayReady(canvas: HTMLCanvasElement) {
		void createGameSession(
			{
				canvas,
				channel,
				settings,
				transport: () => new RemoteStorageAdapter(),
				createApp: createPixiApp,
				loadAssets,
				connectChat: (commands) => {
					const stop = startChatFlow(() => commands, channel);
					return { [Symbol.dispose]: stop };
				},
			},
			lifecycle.signal,
		).then(
			(created) => {
				if (lifecycle.signal.aborted) {
					created[Symbol.dispose]();
					return;
				}
				session = created;
			},
			(error: unknown) => {
				if (lifecycle.signal.aborted) return;
				logger.error("[game] failed to start", error);
			},
		);
	}
</script>

<PixiOverlay onReady={pixiOverlayReady} />
