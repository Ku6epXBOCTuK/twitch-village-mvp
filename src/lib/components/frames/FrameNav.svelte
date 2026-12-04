<script lang="ts">
	import { FRAME_GROUPS, type FrameGroupId } from "#lib/assets/frame-groups.js";

	interface Props {
		current?: FrameGroupId;
	}

	let { current }: Props = $props();
</script>

<nav class="frame-nav" aria-label="Группы анимаций">
	<a href="/frames" class:active={current === undefined}>Все группы</a>
	{#each FRAME_GROUPS as group (group.id)}
		<a
			href={group.href}
			class:active={current === group.id}
			aria-current={current === group.id ? "page" : undefined}
		>
			{group.title}
		</a>
	{/each}
</nav>

<style>
	.frame-nav {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin: 20px 0 0;
	}

	.frame-nav a {
		padding: 8px 12px;
		border: 1px solid #5c745b;
		background: var(--debug-panel);
		color: #cfe8cf;
		font-size: 13px;
		text-decoration: none;
	}

	.frame-nav a:hover {
		background: #263126;
	}

	.frame-nav a.active {
		border-color: #9ecb9e;
		background: #263126;
		color: #e6ece5;
	}
</style>
