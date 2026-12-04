<script lang="ts">
	import { onMount } from "svelte";
	import { ACTION_TOOLS } from "#lib/assets/frame-groups.js";
	import {
		PLAYER_FISH_PHASES,
		PLAYER_SHEET,
		type PlayerAction,
	} from "#lib/assets/sheets.js";
	import ClipCard from "#lib/components/frames/ClipCard.svelte";
	import FrameClipPanel from "#lib/components/frames/FrameClipPanel.svelte";
	import FrameNav from "#lib/components/frames/FrameNav.svelte";
	import { loadPlayerTextures } from "#lib/game/render/assets.js";
	import { PLAYER_ACTION_ANIMATION_SPEED } from "#lib/game/sim/player.js";
	import "../../../lib/styles/debug-page.css";

	type PlayerSide = Awaited<ReturnType<typeof loadPlayerTextures>>["side"];

	const actionNames = Object.keys(PLAYER_SHEET.actionClips) as PlayerAction[];

	let actions = $state<PlayerSide["actions"] | null>(null);
	let fish = $state<PlayerSide["fish"] | null>(null);

	onMount(() => {
		let cancelled = false;
		(async () => {
			const loaded = await loadPlayerTextures();
			if (!cancelled) {
				actions = loaded.side.actions;
				fish = loaded.side.fish;
			}
		})();
		return () => {
			cancelled = true;
		};
	});

	const entries = $derived.by(() => {
		const loaded = actions;
		if (!loaded) return [];
		return actionNames.map((name) => ({
			name,
			tool: ACTION_TOOLS[name],
			frames: PLAYER_SHEET.actionClips[name].frames,
			textures: loaded[name],
		}));
	});

	const fishPhases = PLAYER_FISH_PHASES;
</script>

<svelte:head>
	<title>Кадры действий</title>
</svelte:head>

<main class="debug-page">
	<header>
		<div>
			<h1>Кадры действий</h1>
			<p>Работы игрока, разделённые по инструментам.</p>
		</div>
		<div class="header-actions">
			<a href="/">К игре</a>
			<a href="/tiles">К тайлам</a>
		</div>
	</header>

	<FrameNav current="actions" />

	{#if !actions}
		<p class="hint">Загрузка спрайтов…</p>
	{:else}
		{#each entries as entry (entry.name)}
			<section class="action-group">
				<h2>{entry.tool} · {entry.name}</h2>
				<FrameClipPanel
					textures={entry.textures}
					clip={entry.textures.map((_, index) => index)}
				/>
				{#if entry.name !== "fish"}
					<div class="clip-card">
						<ClipCard
							name={entry.name}
							frames={entry.frames}
							textures={entry.textures}
							speed={PLAYER_ACTION_ANIMATION_SPEED}
						/>
					</div>
				{/if}
				{#if entry.name === "fish" && fish}
					<div class="phases">
						{#each fishPhases as phase (phase.id)}
							<ClipCard
								name={phase.name}
								frames={phase.frames}
								textures={fish[phase.id]}
								speed={PLAYER_ACTION_ANIMATION_SPEED}
							/>
						{/each}
					</div>
				{/if}
			</section>
		{/each}
	{/if}
</main>

<style>
	.action-group {
		padding-top: 24px;
		border-top: 1px solid var(--debug-border);
	}

	.clip-card,
	.phases {
		max-width: 620px;
		margin-top: 20px;
	}

	.phases {
		display: grid;
		gap: 16px;
	}
</style>
