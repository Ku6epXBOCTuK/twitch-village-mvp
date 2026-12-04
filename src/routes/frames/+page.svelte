<script lang="ts">
	import { onMount } from "svelte";
	import { ANIMAL_FRAMES, PLAYER_SHEET } from "#lib/assets/sheets.js";
	import AnimationPreview from "#lib/components/frames/AnimationPreview.svelte";
	import FrameImage from "#lib/components/frames/FrameImage.svelte";
	import SheetGrid from "#lib/components/frames/SheetGrid.svelte";
	import {
		loadAnimals,
		loadPlayer,
		loadPlayerActions,
	} from "#lib/game/render/assets.js";
	import {
		ANIMAL_ANIMATION_SPEED,
		ANIMAL_KINDS,
		type AnimalKind,
	} from "#lib/game/sim/animals.js";
	import {
		PLAYER_ACTION_ANIMATION_SPEED,
		PLAYER_ANIMATION_SPEED,
	} from "#lib/game/sim/player.js";
	import "../../lib/styles/debug-page.css";

	type Assets = {
		player: Awaited<ReturnType<typeof loadPlayer>>;
		playerActions: Awaited<ReturnType<typeof loadPlayerActions>>;
		animals: Awaited<ReturnType<typeof loadAnimals>>;
	};

	const animalFrames = Array.from({ length: ANIMAL_FRAMES.count }, (_, i) => i);

	let assets = $state<Assets | null>(null);
	let selectedPlayer = $state<number | null>(null);
	let selectedAction = $state<number | null>(null);
	let animalKind = $state<AnimalKind>("chicken");
	let selectedAnimal = $state<number | null>(null);

	onMount(() => {
		let cancelled = false;
		(async () => {
			const [player, playerActions, animals] = await Promise.all([
				loadPlayer(),
				loadPlayerActions(),
				loadAnimals(),
			]);
			if (!cancelled) assets = { player, playerActions, animals };
		})();
		return () => {
			cancelled = true;
		};
	});

	const playerTextures = $derived(
		assets ? [...assets.player.idleFront, ...assets.player.walkRight] : [],
	);
	const actionTextures = $derived.by(() => {
		const loaded = assets;
		if (!loaded) return [];
		return (
			Object.keys(
				PLAYER_SHEET.actionClips,
			) as (keyof typeof PLAYER_SHEET.actionClips)[]
		).flatMap((name) => loaded.playerActions[name]);
	});
	const selectedPlayerTexture = $derived(
		selectedPlayer === null ? undefined : playerTextures[selectedPlayer],
	);
	const selectedActionTexture = $derived(
		selectedAction === null ? undefined : actionTextures[selectedAction],
	);
	const clips = $derived.by(() => {
		const loaded = assets;
		if (!loaded) return [];
		return [
			{
				name: "idleFront",
				frames: PLAYER_SHEET.clips.idleFront,
				textures: loaded.player.idleFront,
				speed: PLAYER_ANIMATION_SPEED,
			},
			{
				name: "walkRight",
				frames: PLAYER_SHEET.clips.walkRight,
				textures: loaded.player.walkRight,
				speed: PLAYER_ANIMATION_SPEED,
			},
			...Object.keys(PLAYER_SHEET.actionClips).map((name) => {
				const action = name as keyof typeof PLAYER_SHEET.actionClips;
				return {
					name,
					frames: Array.from(
						{ length: PLAYER_SHEET.actionClips[action].length },
						(_, i) => i,
					),
					textures: loaded.playerActions[action],
					speed: PLAYER_ACTION_ANIMATION_SPEED,
				};
			}),
			...ANIMAL_KINDS.map((kind) => ({
				name: kind,
				frames: animalFrames,
				textures: loaded.animals[kind],
				speed: ANIMAL_ANIMATION_SPEED,
			})),
		];
	});
</script>

<svelte:head>
	<title>Кадры и анимации</title>
</svelte:head>

<main class="debug-page">
	<header>
		<div>
			<h1>Кадры и анимации</h1>
			<p>
				Готовые кадры клипов, из которых собраны персонажи. Номер на кадре —
				индекс в массиве текстур; зелёная рамка означает, что кадр входит в
				клип.
			</p>
		</div>
		<div class="header-actions">
			<a href="/">К игре</a>
			<a href="/tiles">К тайлам</a>
		</div>
	</header>

	{#if !assets}
		<p class="hint">Загрузка спрайтов…</p>
	{:else}
		<section>
			<h2>Игрок</h2>
			<p class="hint">Клипы idleFront и walkRight.</p>
			<div class="atlas-layout">
				<SheetGrid
					textures={playerTextures}
					scale={3}
					selected={selectedPlayer}
					onselect={(index) => (selectedPlayer = index)}
				/>
				<div class="detail">
					{#if selectedPlayerTexture}
						<FrameImage texture={selectedPlayerTexture} scale={8} />
						<div>
							<h3>Кадр {selectedPlayer}</h3>
						</div>
					{:else}
						<p class="hint">Выбери кадр, чтобы увидеть его крупно.</p>
					{/if}
				</div>
			</div>
		</section>

		<section>
			<h2>Действия</h2>
			<p class="hint">Клипы действий игрока.</p>
			<div class="atlas-layout">
				<SheetGrid
					textures={actionTextures}
					scale={3}
					selected={selectedAction}
					onselect={(index) => (selectedAction = index)}
				/>
				<div class="detail">
					{#if selectedActionTexture}
						<FrameImage texture={selectedActionTexture} scale={8} />
						<div>
							<h3>Кадр {selectedAction}</h3>
						</div>
					{:else}
						<p class="hint">Выбери кадр, чтобы увидеть его крупно.</p>
					{/if}
				</div>
			</div>
		</section>

		<section>
			<h2>Животные</h2>
			<p class="hint">
				У каждого вида {ANIMAL_FRAMES.count} кадра; в клип входят все.
			</p>
			<div class="animal-sheets">
				{#each ANIMAL_KINDS as kind (kind)}
					<figure>
						<figcaption class="sheet-caption">{kind}</figcaption>
						<SheetGrid
							textures={assets.animals[kind]}
							scale={3}
							clip={animalFrames}
							selected={animalKind === kind ? selectedAnimal : null}
							onselect={(index) => {
								animalKind = kind;
								selectedAnimal = index;
							}}
						/>
					</figure>
				{/each}
			</div>
		</section>

		<section>
			<h2>Клипы</h2>
			<p class="hint">
				Проигрыватель использует те же текстуры и скорости, что и рендер игры.
				Пауза и стрелки позволяют посмотреть каждый кадр.
			</p>
			<div class="clips">
				{#each clips as clip (clip.name)}
					<article class="clip">
						<h3>{clip.name}</h3>
						<p class="mono">
							{clip.frames.join(", ")}
							· {clip.speed} кадр/тик ≈
							{Math.round(clip.speed * 60)}
							fps
						</p>
						<div class="strip">
							{#each clip.textures as texture, position (position)}
								<div class="thumb">
									<FrameImage {texture} scale={2} />
									<span class="mono">#{clip.frames[position] ?? position}</span>
								</div>
							{/each}
						</div>
						<AnimationPreview
							textures={clip.textures}
							frames={clip.frames}
							speed={clip.speed}
						/>
					</article>
				{/each}
			</div>
		</section>
	{/if}
</main>

<style>
	.sheet-caption {
		margin-top: 0;
		margin-bottom: 10px;
	}

	.clips {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
		gap: 16px;
	}

	.clip {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 14px;
		border: 1px solid var(--debug-border);
		background: var(--debug-panel);
	}

	.clip .mono {
		margin: 0;
	}

	.strip {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}

	.thumb {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
	}
</style>
