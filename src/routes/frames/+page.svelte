<script lang="ts">
	import { onMount } from "svelte";
	import AnimationPreview from "#lib/components/frames/AnimationPreview.svelte";
	import FrameImage from "#lib/components/frames/FrameImage.svelte";
	import SheetGrid from "#lib/components/frames/SheetGrid.svelte";
	import {
		ANIMAL_ANIMATION_SPEED,
		ANIMAL_COLUMNS,
		ANIMAL_FRAME_COUNT,
		ANIMAL_FRAME_SIZE,
		ANIMAL_KINDS,
		ANIMAL_PATHS,
		type AnimalKind,
	} from "#lib/game/sim/animals.js";
	import {
		loadAnimals,
		loadPlayer,
		loadPlayerActions,
	} from "#lib/game/render/assets.js";
	import {
		PLAYER_ACTION_ANIMATION_SPEED,
		PLAYER_ACTION_CLIPS,
		PLAYER_ACTION_COLUMNS,
		PLAYER_ACTION_FRAME_SIZE,
		PLAYER_ACTION_PATH,
		PLAYER_ACTION_SHEET_ROWS,
		PLAYER_ACTION_STRIDE_HEIGHT,
		PLAYER_ANIMATION_SPEED,
		PLAYER_CLIPS,
		PLAYER_COLUMNS,
		PLAYER_FRAME_SIZE,
		PLAYER_PATH,
		PLAYER_SHEET_ROWS,
	} from "#lib/game/sim/player.js";
	import type { AssetPath } from "$app/types";
	import "../../lib/styles/debug-page.css";

	type Assets = {
		player: Awaited<ReturnType<typeof loadPlayer>>;
		playerActions: Awaited<ReturnType<typeof loadPlayerActions>>;
		animals: Awaited<ReturnType<typeof loadAnimals>>;
	};

	interface Sheet {
		path: AssetPath;
		columns: number;
		rows: number;
		size: number;
		stride: number;
	}

	const playerSheet: Sheet = {
		path: PLAYER_PATH,
		columns: PLAYER_COLUMNS,
		rows: PLAYER_SHEET_ROWS,
		size: PLAYER_FRAME_SIZE,
		stride: PLAYER_FRAME_SIZE,
	};
	const actionSheet: Sheet = {
		path: PLAYER_ACTION_PATH,
		columns: PLAYER_ACTION_COLUMNS,
		rows: PLAYER_ACTION_SHEET_ROWS,
		size: PLAYER_ACTION_FRAME_SIZE,
		stride: PLAYER_ACTION_STRIDE_HEIGHT,
	};
	const animalSheet: Omit<Sheet, "path"> = {
		columns: ANIMAL_COLUMNS,
		rows: ANIMAL_FRAME_COUNT / ANIMAL_COLUMNS,
		size: ANIMAL_FRAME_SIZE,
		stride: ANIMAL_FRAME_SIZE,
	};
	const animalFrames = Array.from({ length: ANIMAL_FRAME_COUNT }, (_, i) => i);
	const playerClipFrames = [
		...PLAYER_CLIPS.idleFront,
		...PLAYER_CLIPS.walkRight,
	];
	const actionClipsText = Object.entries(PLAYER_ACTION_CLIPS)
		.map(([name, frames]) => `${name}: ${frames.join(", ")}`)
		.join("; ");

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

	const clips = $derived.by(() => {
		const loaded = assets;
		if (!loaded) return [];
		return [
			{
				name: "idleFront",
				sheet: playerSheet,
				frames: PLAYER_CLIPS.idleFront,
				textures: loaded.player.idleFront,
				speed: PLAYER_ANIMATION_SPEED,
			},
			{
				name: "walkRight",
				sheet: playerSheet,
				frames: PLAYER_CLIPS.walkRight,
				textures: loaded.player.walkRight,
				speed: PLAYER_ANIMATION_SPEED,
			},
			...Object.keys(PLAYER_ACTION_CLIPS).map((name) => {
				const action = name as keyof typeof PLAYER_ACTION_CLIPS;
				return {
					name,
					sheet: actionSheet,
					frames: PLAYER_ACTION_CLIPS[action],
					textures: loaded.playerActions[action],
					speed: PLAYER_ACTION_ANIMATION_SPEED,
				};
			}),
			...ANIMAL_KINDS.map((kind) => ({
				name: kind,
				sheet: { ...animalSheet, path: ANIMAL_PATHS[kind] },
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
				Спрайтлисты и клипы, из которых собраны персонажи. Номер на кадре —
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
			<h2>Player.png · {PLAYER_COLUMNS}×{PLAYER_SHEET_ROWS}</h2>
			<p class="hint">
				Кадр 32×32. В клипах: idleFront —
				{PLAYER_CLIPS.idleFront[0]}–{PLAYER_CLIPS.idleFront.at(-1)}, walkRight —
				{PLAYER_CLIPS.walkRight[0]}–{PLAYER_CLIPS.walkRight.at(-1)}.
			</p>
			<div class="atlas-layout">
				<SheetGrid
					{...playerSheet}
					scale={3}
					clip={playerClipFrames}
					selected={selectedPlayer}
					onselect={(index) => (selectedPlayer = index)}
				/>
				<div class="detail">
					{#if selectedPlayer !== null}
						<FrameImage {...playerSheet} index={selectedPlayer} scale={8} />
						<div>
							<h3>Кадр {selectedPlayer}</h3>
							<p class="mono">
								столбец {selectedPlayer % PLAYER_COLUMNS} · строка
								{Math.floor(selectedPlayer / PLAYER_COLUMNS)}
							</p>
						</div>
					{:else}
						<p class="hint">Выбери кадр, чтобы увидеть его крупно.</p>
					{/if}
				</div>
			</div>
		</section>

		<section>
			<h2>
				Player_Actions.png · {PLAYER_ACTION_COLUMNS}×{PLAYER_ACTION_SHEET_ROWS}
			</h2>
			<p class="hint">
				Кадр 48×48: ряд 96×48 делён на два кадра. Клипы: {actionClipsText}.
			</p>
			<div class="atlas-layout">
				<SheetGrid
					{...actionSheet}
					scale={3}
					clip={PLAYER_ACTION_CLIPS.chop}
					selected={selectedAction}
					onselect={(index) => (selectedAction = index)}
				/>
				<div class="detail">
					{#if selectedAction !== null}
						<FrameImage {...actionSheet} index={selectedAction} scale={8} />
						<div>
							<h3>Кадр {selectedAction}</h3>
							<p class="mono">
								столбец {selectedAction % PLAYER_ACTION_COLUMNS} · строка
								{Math.floor(selectedAction / PLAYER_ACTION_COLUMNS)}
							</p>
						</div>
					{:else}
						<p class="hint">Выбери кадр, чтобы увидеть его крупно.</p>
					{/if}
				</div>
			</div>
		</section>

		<section>
			<h2>Животные · {ANIMAL_COLUMNS}×{animalSheet.rows}</h2>
			<p class="hint">
				У каждого вида {ANIMAL_FRAME_COUNT} кадра подряд; в клип входят все.
			</p>
			<div class="animal-sheets">
				{#each ANIMAL_KINDS as kind (kind)}
					<figure>
						<figcaption class="sheet-caption">{kind}</figcaption>
						<SheetGrid
							{...animalSheet}
							path={ANIMAL_PATHS[kind]}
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
							{#each clip.frames as frame, position (position)}
								<div class="thumb">
									<FrameImage
										path={clip.sheet.path}
										columns={clip.sheet.columns}
										rows={clip.sheet.rows}
										size={clip.sheet.size}
										stride={clip.sheet.stride}
										index={frame}
										scale={2}
									/>
									<span class="mono">#{frame}</span>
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
