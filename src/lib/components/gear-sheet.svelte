<script lang="ts">
	import type { StatKey } from '#lib/calculator/model.js';
	import type { ChangeTarget, GearComparisonCandidate } from '#lib/calculator/gear-comparison-import.js';
	import type { DamageView } from '#lib/calculator/damage-view.js';
	import * as Sheet from './ui/sheet/index.js';
	import { Button } from './ui/button/index.js';
	import PocketHeader from './pocket-header.svelte';
	import ChangeGem from './change-gem.svelte';

	let { open = $bindable(), candidate, remaining, statLabels, results, replace, cancel }: {
		open: boolean;
		candidate: GearComparisonCandidate | undefined;
		remaining: number;
		statLabels: Record<StatKey, string>;
		results: DamageView;
		replace: (target: ChangeTarget) => void;
		cancel: () => void;
	} = $props();
	const numbers = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', maximumFractionDigits: 5 });
</script>

<Sheet.Root bind:open onOpenChange={(next) => { if (!next && candidate) cancel(); }}>
	<Sheet.Content side="right" class="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
		<PocketHeader title="Import gear" character="Hero (Greatsword)">
			{remaining > 1 ? `${remaining} items to compare` : 'Both changes are in use.'}
		</PocketHeader>
		{#if candidate}
			<div class="gear">
				<h3>{candidate.label}</h3>
				<p>{candidate.item.pieceType}{candidate.item.enchantLevel !== undefined ? ` · Lv. ${candidate.item.enchantLevel}` : ''}</p>
				<dl>
					{#each Object.keys(candidate.changes) as key (key)}
						{const pair = $derived(candidate.changes[key as StatKey])}
						{#if pair}
							<div>
								<dt>{statLabels[key as StatKey]}</dt>
								<dd>{pair[0] ? numbers.format(pair[0]) : ''} {pair[1] ? numbers.format(pair[1]) + '%' : ''}</dd>
							</div>
						{/if}
					{/each}
				</dl>
				{#if candidate.omitted.length}
					<p>Not included in damage calculations — {candidate.omitted.map(({ stat }) => stat).join(', ')}.</p>
				{/if}
				<h3>Which change should this replace?</h3>
				<p>Your base stats, buffs and other change will stay the same.</p>
				{#each results.bars as bar (bar.id)}
					<button class="destination" data-panel={bar.id} onclick={() => replace(bar.id)}>
						<ChangeGem side={bar.id} /> Replace {bar.label}
						<span>Now {bar.value}</span>
					</button>
				{/each}
				<Button variant="outline" class="mt-3 w-full" onclick={cancel}>Cancel</Button>
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<style>
	.gear { margin-inline: var(--sheet-pad); border-top: 2px solid var(--foreground); overflow-wrap: anywhere; padding-bottom: 2rem; }
	h3 { font: 700 1.35rem/1.16 var(--font-display); letter-spacing: -.03em; margin: 1.4rem 0 .42rem; }
	p { color: var(--muted-foreground); line-height: 1.5; margin-bottom: 1rem; }
	dl { margin-bottom: .85rem; border-top: 1px solid var(--border); }
	dl div, .destination { display: flex; align-items: center; gap: .6rem; font-weight: 560; }
	dl div { justify-content: space-between; padding-block: .65rem; border-bottom: 1px solid var(--border); }
	dd { font: 580 .875rem var(--font-mono); color: var(--positive); }
	.destination { padding: .8rem; border-radius: .65rem; border: 1px solid transparent; background: var(--tint); color: var(--ink); width: 100%; font-weight: 630; margin-top: .55rem; transition: border-color .16s; }
	.destination:hover { border-color: var(--ink); }
	.destination span { margin-left: auto; font-variant-numeric: tabular-nums; font-size: .8125rem; }
</style>
