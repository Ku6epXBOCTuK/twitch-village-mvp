<script lang="ts">
	const COLORS = ["#ffd24a", "#ff5a5a", "#61e07a", "#7be8f0"];
	const BULB_COUNT = 24;

	const bulbs = Array.from({ length: BULB_COUNT }, (_, index) => {
		const t = (index + 0.5) / BULB_COUNT;
		return {
			left: `${t * 100}%`,
			top: `${6 + 136 * t * (1 - t)}px`,
			color: COLORS[index % COLORS.length],
			delay: `-${(index % 6) * 0.3}s`,
		};
	});
</script>

<div class="garland" aria-hidden="true">
	<svg
		class="wire"
		viewBox="0 0 1000 64"
		preserveAspectRatio="none"
		fill="none"
	>
		<path
			d="M 0 6 Q 500 74 1000 6"
			stroke="#2c2418"
			stroke-width="2"
			vector-effect="non-scaling-stroke"
		/>
	</svg>
	{#each bulbs as bulb (bulb.left)}
		<span
			class="bulb"
			style:--left={bulb.left}
			style:--top={bulb.top}
			style:--color={bulb.color}
			style:--delay={bulb.delay}
		>
			<span class="cap"></span>
			<span class="glow"></span>
		</span>
	{/each}
</div>

<style>
	.garland {
		position: fixed;
		top: 0;
		left: 0;
		width: 100vw;
		height: 64px;
		pointer-events: none;
		z-index: 10;
	}
	.wire {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.bulb {
		position: absolute;
		left: var(--left);
		top: var(--top);
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.cap {
		width: 8px;
		height: 4px;
		background: #2c2418;
		border-radius: 1px 1px 0 0;
	}
	.glow {
		width: 10px;
		height: 13px;
		border-radius: 5px 5px 4px 4px;
		background: var(--color);
		box-shadow: 0 0 8px 2px var(--color);
		animation: twinkle 1.8s ease-in-out infinite alternate;
		animation-delay: var(--delay);
	}
	@keyframes twinkle {
		from {
			opacity: 0.55;
			box-shadow: 0 0 4px 1px var(--color);
		}
		to {
			opacity: 1;
			box-shadow: 0 0 12px 4px var(--color);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.glow {
			animation: none;
		}
	}
</style>
