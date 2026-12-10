<script lang="ts">
	import { FRAME_GROUPS } from "#lib/assets/frame-groups.js";
	import DebugHeader from "#lib/components/debug/DebugHeader.svelte";
	import "#lib/styles/debug-page.css";
</script>

<svelte:head>
	<title>Кадры и анимации</title>
</svelte:head>

<main class="debug-page">
	<DebugHeader
		title="Кадры и анимации"
		description="Готовые кадры и клипы персонажей. Выбери группу, чтобы посмотреть атлас и проигрыватель без смешанных анимаций."
	/>

	<section>
		<h2>Группы</h2>
		<div class="links">
			{#each FRAME_GROUPS as group (group.id)}
				<a class="card" href={group.href}>
					<strong>{group.title}</strong>
					<span class="mono">{group.description}</span>
				</a>
			{/each}
		</div>
	</section>
</main>

<style>
	.links {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 14px 16px;
		border: 1px solid var(--debug-border);
		background: var(--debug-panel);
		color: var(--debug-text);
		text-decoration: none;
		min-width: 180px;
	}

	.card:hover {
		background: #263126;
	}
</style>
