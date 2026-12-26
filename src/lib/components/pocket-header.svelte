<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getClassArt, type ClassArt } from '#lib/calculator/class-art.js';
	import { getClassPortrait } from '#lib/calculator/class-portraits.js';
	import * as Sheet from './ui/sheet/index.js';

	let {
		title, character, children, extra, ref = $bindable(null)
	}: {
		title: string;
		character: string | ClassArt;
		children: Snippet;
		extra?: Snippet;
		ref?: HTMLHeadingElement | null;
	} = $props();
	const art = $derived(getClassPortrait(typeof character === 'string' ? getClassArt(character).src : character.src));
</script>

<Sheet.Header class="pocket-header">
	<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<Sheet.Title bind:ref tabindex={-1}><span>{title}</span></Sheet.Title>
		{@render extra?.()}
	</div>
	<Sheet.Description>{@render children()}</Sheet.Description>
	<div class="sticker" aria-hidden="true">
		<img alt="" src={art.src} style:--scale={art.scale} style:--offset={art.offsetY + '%'} />
	</div>
</Sheet.Header>

<style>
	:global([data-slot=sheet-header].pocket-header) {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		flex-shrink: 0;
		justify-content: center;
		gap: .52rem;
		min-height: 6.9rem;
		padding: 1.25rem 10.25rem 1.2rem var(--sheet-pad);
		background: var(--popover);
	}
	:global(.pocket-header [data-slot=sheet-title]) {
		font-size: 1.95rem;
		line-height: 1.1;
		letter-spacing: -.045em;
		font-weight: 765;
		outline: none;
	}
	:global(.pocket-header [data-slot=sheet-title]) span {
		position: relative;
		isolation: isolate;
	}
	:global(.pocket-header [data-slot=sheet-title]) span::before {
		content: '';
		position: absolute;
		background: var(--pocket);
		inset: auto -.075em .095em;
		height: .28em;
		z-index: -1;
		transform: rotate(-2.5deg);
		transform-origin: left;
	}
	:global(.dark .pocket-header [data-slot=sheet-title]) span::before {
		background: color-mix(in srgb,var(--pocket),var(--popover) 51%);
	}
	:global(.pocket-header [data-slot=sheet-description]) {
		line-height: 1.45;
		text-wrap: pretty;
	}
	.sticker {
		position: absolute;
		isolation: isolate;
		z-index: -1;
		inset: auto 3.25rem -.7rem auto;
		width: 6.3rem;
		height: 6.3rem;
		pointer-events: none;
	}
	.sticker::before, .sticker::after {
		content: '';
		position: absolute;
		z-index: -1;
	}
	.sticker::before {
		inset: -2rem -4rem 0 -3.5rem;
		background: radial-gradient(color-mix(in srgb, var(--pocket), transparent 36%) 1.1px, transparent 1.3px) 0 0 / 6px 6px;
		mask-image: radial-gradient(ellipse at 55% 100%, black 12%, transparent 72%);
	}
	.sticker::after {
		inset: -.7rem -1.45rem -2.25rem;
		background: var(--pocket);
		clip-path: polygon(50% 0,56% 24%,74% 5%,69% 32%,93% 19%,77% 41%,100% 45%,81% 55%,99% 68%,73% 68%,80% 94%,60% 74%,52% 100%,42% 72%,21% 92%,29% 67%,2% 71%,21% 53%,0 41%,24% 37%,8% 15%,35% 28%,28% 3%,46% 25%);
	}
	.sticker img {
		position: absolute;
		inset: calc(50% - var(--scale) * 62.5% + var(--offset)) auto auto calc(50% - var(--scale) * 62.5%);
		width: calc(125% * var(--scale));
		max-width: none;
		aspect-ratio: 1;
		object-fit: contain;
		filter: drop-shadow(1px 1px white) drop-shadow(-1px -1px white) drop-shadow(2px 2px 0 #763c2740);
		animation: settle .32s cubic-bezier(.2,.8,.24,1.15);
	}
	@keyframes settle {
		from { transform: translateY(.32rem) rotate(-4deg); opacity: .5; }
	}
	@container sheet (width < 28rem) {
		:global([data-slot=sheet-header].pocket-header) { min-height: 6rem; padding-right: 7.4rem; gap: .38rem; }
		:global(.pocket-header [data-slot=sheet-title]) { font-size: 1.66rem; }
		:global(.pocket-header [data-slot=sheet-description]) { font-size: .8125rem; }
		.sticker { width: 5rem; height: 5rem; right: 2.3rem; bottom: -.5rem; }
	}
	@container sheet (width < 22rem) {
		:global([data-slot=sheet-header].pocket-header) { padding-right: 6.35rem; }
		.sticker { width: 4.2rem; height: 4.2rem; right: 2.1rem; }
	}
</style>
