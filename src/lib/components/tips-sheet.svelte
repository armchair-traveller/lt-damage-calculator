<script lang="ts">
	import * as Sheet from './ui/sheet/index.js';
	import PocketHeader from './pocket-header.svelte';
	import ChangeGem from './change-gem.svelte';

	let { open = $bindable() }: { open: boolean } = $props();
	const shortcuts = [
		['Find a stat', ['/']],
		['Move down', ['Enter']],
		['Move up', ['Shift', 'Enter']],
		['Next field', ['Tab']],
		['Previous field', ['Shift', 'Tab']],
		['Leave a field', ['Esc']]
	] as const;
</script>

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
		<PocketHeader title="Input tips" character="Maestro">Compare two upgrades.</PocketHeader>
		<div class="guide">
			<h3>Start with your stats</h3>
			<p>Enter your current numbers in Base or import a screenshot. On a phone, tap the values under each stat to edit them.</p>
			<h3>Enter only the difference</h3>
			<p>Put one upgrade in A and the other in B. Use a minus sign for a loss. Leave unchanged stats blank.</p>
			<table>
				<caption class="sr-only">Example changes in flat and percentage fields</caption>
				<thead><tr><th>Upgrade</th><th>Flat</th><th>Percent</th></tr></thead>
				<tbody>
					{#each ['a','b'] as const as side (side)}
						<tr data-panel={side}>
							<th scope="row"><span><ChangeGem {side} />Change {side.toUpperCase()}</span></th>
							<td>{side === 'a' ? '+300' : '−100'}</td><td>{side === 'a' ? '+5%' : '+8%'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<p>For Change A, type <b>300</b> in the flat field and <b>5</b> in the % field.</p>
			<h3>Find a stat</h3>
			<p>Search by name or abbreviation, like <b>ATK</b> or <b>CDMG</b>. Press Enter to edit the first match and Esc to return to search.</p>
			<h3>Keyboard shortcuts</h3>
			<dl>
				{#each shortcuts as [label, keys] (label)}
					<div><dt>{label}</dt><dd>{#each keys as key (key)}<kbd>{key}</kbd>{/each}</dd></div>
				{/each}
			</dl>
		</div>
	</Sheet.Content>
</Sheet.Root>

<style>
	.guide { margin-inline: var(--sheet-pad); border-top: 2px solid var(--foreground); padding-bottom: 2rem; }
	h3 { font: 700 1.3rem/1.2 var(--font-display); letter-spacing: -.025em; margin: 1.32rem 0 .38rem; }
	p { color: var(--muted-foreground); line-height: 1.55; }
	b { color: var(--foreground); font-weight: 620; }
	table { width: 100%; text-align: right; margin: .88rem 0 .65rem; }
	th, td { padding: .58rem .65rem; font-weight: 570; }
	th:first-child { text-align: left; }
	thead { background: var(--muted); font-size: .8125rem; color: var(--muted-foreground); }
	tbody tr { color: var(--ink); background: var(--tint); border-block: 1px solid var(--border); }
	span { display: inline-flex; align-items: center; gap: .28rem; --gem-size: 1.15rem; }
	td { font: 640 .875rem var(--font-mono); letter-spacing: -.03em; }
	dl div { display: flex; align-items: center; justify-content: space-between; min-height: 2.58rem; border-bottom: 1px solid var(--border); }
	dd { display: flex; gap: .25rem; }
	kbd { background: var(--card); padding: .12rem .36rem; border: 1px solid var(--border); border-bottom-width: 2px; border-radius: .35rem; font-size: .75rem; }
</style>
