<script lang="ts">
	import { onMount } from "svelte";
	import { ACTION_TOOLS } from "#lib/assets/frame-groups.js";
	import {
		PLAYER_SHEET,
		type PlayerAction,
		type PlayerClip,
	} from "#lib/assets/sheets.js";
	import FrameImage from "#lib/components/frames/FrameImage.svelte";
	import FrameNav from "#lib/components/frames/FrameNav.svelte";
	import PlayerSheetGrid from "#lib/components/frames/PlayerSheetGrid.svelte";
	import { loadPlayerSheet } from "#lib/game/render/assets.js";
	import "../../../lib/styles/debug-page.css";

	type Sheet = Awaited<ReturnType<typeof loadPlayerSheet>>;

	const clipNames = Object.keys(PLAYER_SHEET.clips) as PlayerClip[];
	const actionNames = (
		Object.keys(PLAYER_SHEET.actionClips) as PlayerAction[]
	).filter((name) => name !== "fish");

	const legend = [
		...clipNames.map((name) => ({
			name,
			frames: PLAYER_SHEET.clips[name],
			layer: "без инструмента",
		})),
		...actionNames.map((name) => ({
			name: `${ACTION_TOOLS[name]} · ${name}`,
			frames: PLAYER_SHEET.actionClips[name].frames,
			layer: PLAYER_SHEET.actionClips[name].tools
				? "инструменты"
				: "без инструмента",
		})),
		...PLAYER_SHEET.fishPhases.map((phase) => ({
			name: `Удочка · ${phase.name}`,
			frames: phase.frames,
			layer: "инструменты",
		})),
	];
	const used = legend.flatMap((item) => item.frames);

	let sheet = $state<Sheet | null>(null);
	let tooled = $state(true);
	let selected = $state<number | null>(null);

	onMount(() => {
		let cancelled = false;
		(async () => {
			const loaded = await loadPlayerSheet();
			if (!cancelled) sheet = loaded;
		})();
		return () => {
			cancelled = true;
		};
	});

	const textures = $derived(sheet ? sheet[tooled ? "tooled" : "plain"] : []);
	const selectedTexture = $derived(
		selected === null ? undefined : textures[selected],
	);
	const selectedRow = $derived(
		selected === null ? null : Math.floor(selected / PLAYER_SHEET.columns),
	);
	const selectedColumn = $derived(
		selected === null ? null : selected % PLAYER_SHEET.columns,
	);
	const selectedClips = $derived.by(() => {
		const index = selected;
		if (index === null) return [];
		return legend
			.filter((item) => item.frames.includes(index))
			.map((item) => item.name);
	});
</script>

<svelte:head>
	<title>Все кадры игрока</title>
</svelte:head>

<main class="debug-page">
	<header>
		<div>
			<h1>Все кадры игрока</h1>
			<p>
				Полный лист: {PLAYER_SHEET.columns} кадров × {PLAYER_SHEET.rows}
				анимаций. Номер на кадре — индекс в листе; зелёная рамка — кадры,
				используемые в боковых клипах. Спрайт смотрит вправо, влево зеркалится.
			</p>
		</div>
		<div class="header-actions">
			<a href="/">К игре</a>
			<a href="/tiles">К тайлам</a>
		</div>
	</header>

	<FrameNav current="sheet" />

	{#if !sheet}
		<p class="hint">Загрузка спрайтов…</p>
	{:else}
		<section>
			<h2>Лист</h2>
			<div class="modes">
				<button
					type="button"
					class:active={!tooled}
					onclick={() => (tooled = false)}
				>
					Без инструментов
				</button>
				<button
					type="button"
					class:active={tooled}
					onclick={() => (tooled = true)}
				>
					С инструментами
				</button>
			</div>
			<div class="atlas-layout">
				<PlayerSheetGrid
					{textures}
					{used}
					{selected}
					onselect={(index) => (selected = index)}
				/>
				<div class="detail">
					{#if selectedTexture}
						<FrameImage texture={selectedTexture} scale={4} />
						<div>
							<h3>Кадр {selected}</h3>
							<p class="mono">
								строка {selectedRow} · столбец {selectedColumn}
							</p>
							<p class="mono">
								Клипы:
								{selectedClips.length ? selectedClips.join(", ") : "нет"}
							</p>
						</div>
					{:else}
						<p class="hint">Выбери кадр, чтобы увидеть его крупно.</p>
					{/if}
				</div>
			</div>
		</section>

		<section>
			<h2>Сейчас используются</h2>
			<p class="hint">
				Эти номера записаны в `PLAYER_SHEET`. Чтобы заменить анимацию, выбери
				другие кадры на листе и поставь их индексы вместо указанных.
			</p>
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th>Клип</th>
							<th>Кадры</th>
							<th>Слой</th>
						</tr>
					</thead>
					<tbody>
						{#each legend as item (item.name)}
							<tr>
								<td>{item.name}</td>
								<td class="mono">{item.frames.join(", ")}</td>
								<td>{item.layer}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</main>

<style>
	.modes {
		display: flex;
		gap: 8px;
		margin-bottom: 14px;
	}

	.modes button {
		padding: 8px 12px;
		border: 1px solid #5c745b;
		background: var(--debug-panel);
		color: #cfe8cf;
		font: inherit;
		font-size: 13px;
		cursor: pointer;
	}

	.modes button:hover {
		background: #263126;
	}

	.modes button.active {
		border-color: #9ecb9e;
		background: #263126;
		color: #e6ece5;
	}
</style>
