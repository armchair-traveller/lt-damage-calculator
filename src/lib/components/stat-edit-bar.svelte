<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ChevronUpIcon from '@lucide/svelte/icons/chevron-up';
	import type { StatField } from '$lib/calculator/stat-editor.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import ChangeGem from './change-gem.svelte';

	let { field, label, previousId, nextId, onMove, onSign, onDone }: {
		field: StatField;
		label: string;
		previousId: string | null | undefined;
		nextId: string | null | undefined;
		onMove: (id: string | null | undefined) => void;
		onSign: () => void;
		onDone: () => void;
	} = $props();

	// Some mobile keyboards resize only the visual viewport. Keep the editing
	// controls above them without moving the table as the user pans the page.
	function aboveKeyboard(node: HTMLElement) {
		const viewport = window.visualViewport;
		if (!viewport) return;
		function position() {
			if (!viewport) return;
			const inset = window.innerHeight - viewport.height - viewport.offsetTop;
			node.style.bottom = `${viewport.scale === 1 ? Math.max(0, inset) : 0}px`;
		}
		function reveal() {
			position();
			const input = document.activeElement;
			if (!viewport || viewport.scale !== 1 || !input?.closest('.stat-cell')) return;
			const overlap = input.getBoundingClientRect().bottom - node.getBoundingClientRect().top;
			if (overlap > -8) window.scrollBy(0, overlap + 12);
		}
		let frame = requestAnimationFrame(reveal);
		function scheduleReveal() {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(reveal);
		}
		document.addEventListener('focusin', scheduleReveal);
		viewport.addEventListener('resize', reveal);
		viewport.addEventListener('scroll', position);
		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener('focusin', scheduleReveal);
			viewport.removeEventListener('resize', reveal);
			viewport.removeEventListener('scroll', position);
		};
	}
</script>

<div class="edit-bar" role="group" aria-label="Edit stat" {@attach aboveKeyboard}
	onpointerdown={(event) => event.preventDefault()}>
	<div class="context" data-panel={field.panelId}>
		<span>
			{#if field.panelId === 'base'}
				Base
			{:else}
				<ChangeGem side={field.panelId} />
				<span class="change">Change</span> {field.panelId.toUpperCase()}
			{/if}
			· {field.index === 0 ? 'Flat' : 'Percent'}
		</span>
		<strong>{label}</strong>
	</div>
	{#if field.panelId !== 'base'}
		<Button variant="secondary" size="icon" tabindex={-1} aria-label="Change sign" onclick={onSign}><span class="sign">±</span></Button>
	{/if}
	<Button variant="ghost" size="icon" tabindex={-1} aria-label="Previous stat" disabled={!previousId} onclick={() => onMove(previousId)}>
		<ChevronUpIcon />
	</Button>
	<Button variant="ghost" size="icon" tabindex={-1} aria-label="Next stat" disabled={!nextId} onclick={() => onMove(nextId)}>
		<ChevronDownIcon />
	</Button>
	<Button tabindex={-1} onclick={onDone}>Done</Button>
</div>

<style>
	.edit-bar {
		position: fixed;
		bottom: 0;
		inset-inline: var(--rail-size) 0;
		z-index: 51;
		display: flex;
		align-items: center;
		gap: .25rem;
		background: var(--popover);
		border-top: 1px solid var(--border);
		padding: .5rem var(--gutter) max(.5rem,env(safe-area-inset-bottom));
		box-shadow: 0 -.25rem 1.25rem rgb(20 19 23 / 5%);
		--gem-size: 1rem;
	}
	.context { min-width: 0; margin-right: auto; }
	.context span { display: flex; align-items: center; gap: .2rem; color: var(--ink,var(--muted-foreground)); font-size: .75rem; font-weight: 605; }
	.context strong { display: block; font-size: .875rem; font-weight: 615; text-overflow: ellipsis; white-space: nowrap; overflow: hidden; }
	.sign { font-size: 1.25rem; }
	.edit-bar :global(button) { min-height: 2.5rem; min-width: 2.5rem; touch-action: manipulation; }
	.edit-bar :global(button svg) { width: 1.1rem; height: 1.1rem; }
	@media (max-width: 23rem) {
		.edit-bar { gap: 0; }
		.context .change { display: none; }
		.context strong { font-size: .8125rem; }
	}
</style>
