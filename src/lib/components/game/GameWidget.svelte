<script lang="ts">
	import { onMount } from "svelte";
	import { startChatFlow } from "#lib/chat/flow.js";
	import { RemoteStorageAdapter } from "#lib/features/persistence/remote-adapter.js";
	import {
		createGameSession,
		createPixiApp,
		type GameSession,
	} from "#lib/game/bootstrap/session/index.js";
	import { loadAssets } from "#lib/game/render/assets.js";
	import { parseSettings } from "#lib/game/sim/settings.js";
	import { logger } from "#lib/logger.js";
	import { page } from "$app/state";
	import PixiOverlay from "./PixiOverlay.svelte";

	interface Props {
		channel: string;
	}

	let { channel }: Props = $props();

	const settings = parseSettings(page.url.searchParams);
	const mode =
		page.url.searchParams.get("mode") === "active" ? "active" : "background";
	const startupAbort = new AbortController();
	let session: GameSession | undefined;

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
					channel,
					settings,
					mode,
					profileStorage: new RemoteStorageAdapter(),
					createApp: createPixiApp,
					loadAssets,
					connectChat: (commands) => {
						const stop = startChatFlow(() => commands, channel);
						return { [Symbol.dispose]: stop };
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
			logger.error("[game] failed to start", error);
		}
	}

	function pixiOverlayReady(canvas: HTMLCanvasElement) {
		void mountSession(canvas);
	}
</script>

<PixiOverlay onReady={pixiOverlayReady} />
