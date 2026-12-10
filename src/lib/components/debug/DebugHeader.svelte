<script lang="ts">
	import { page } from "$app/state";

	interface Props {
		title: string;
		description: string;
	}

	let { title, description }: Props = $props();

	const LINKS = [
		{ href: "/frames", label: "К кадрам" },
		{ href: "/places", label: "К местам" },
		{ href: "/tiles", label: "К тайлам" },
	] as const;

	const isCurrent = (href: string) => {
		const pathname = page.url.pathname;
		return href === "/"
			? pathname === "/"
			: pathname === href || pathname.startsWith(`${href}/`);
	};
</script>

<header>
	<div>
		<h1>{title}</h1>
		<p>{description}</p>
	</div>
	<div class="header-actions">
		{#each LINKS as link (link.href)}
			<a
				href={link.href}
				class:current={isCurrent(link.href)}
				aria-current={isCurrent(link.href) ? "page" : undefined}
			>
				{link.label}
			</a>
		{/each}
	</div>
</header>

<style>
	.header-actions a.current {
		border-color: var(--debug-accent);
		background: #263126;
		color: #e6ece5;
	}
</style>
