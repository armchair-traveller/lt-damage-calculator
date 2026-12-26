<script lang="ts">
	import { getClassPortrait } from '$lib/calculator/class-portraits.js';
	import type { ClassArt } from '$lib/calculator/class-art.js';

	let { art, banner = false }: { art: ClassArt; banner?: boolean } = $props();
	const portrait = $derived(getClassPortrait(art.src));
</script>

<span
	class={banner ? 'banner' : 'avatar'}
	style:--scale={banner ? portrait.scale : 56 / portrait.width}
	style:--x={`${banner ? 0 : -portrait.x}%`}
	style:--y={`${banner ? portrait.offsetY : -portrait.y}%`}
	aria-hidden="true"
>
	{#key portrait.src}
		<img src={portrait.src} alt="" fetchpriority={banner ? 'high' : 'auto'} decoding="async" />
	{/key}
</span>

<style>
	.avatar,
	.banner,
	img {
		display: block;
		width: 100%;
		height: 100%;
	}
	.avatar {
		flex: none;
		width: 2rem;
		height: 2rem;
		overflow: hidden;
		border-radius: 50%;
		background: var(--muted);
	}
	img {
		object-fit: contain;
	}
	.avatar img {
		transform-origin: top left;
		transform: translate(50%, 50%) scale(var(--scale)) translate(var(--x), var(--y));
	}
	.banner img {
		transform: translateY(var(--y)) scale(var(--scale));
	}
	.banner {
		pointer-events: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.banner img {
			animation: arrive 280ms cubic-bezier(.22, .9, .3, 1.12);
		}
		@keyframes arrive {
			from {
				opacity: 0;
				translate: 0 4%;
				rotate: 3deg;
			}
		}
	}
</style>
