<script lang="ts">
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import ShieldIcon from '@lucide/svelte/icons/shield';
	import { PERCENTLESS_STATS, STAT_KEYS, type StatKey, type calculateDashboard } from '#lib/calculator/model.js';
	import * as Sheet from './ui/sheet/index.js';
	import * as Tabs from './ui/tabs/index.js';
	import PocketHeader from './pocket-header.svelte';

	let { open = $bindable(), report, statLabels, context, count }: {
		open: boolean;
		report: ReturnType<typeof calculateDashboard>;
		statLabels: Record<StatKey,string>;
		context: string;
		count: number;
	} = $props();

	const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
	const delta = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
	const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 2 });
	const defenses = [
		{ id: 'multiplier', label: 'Scaling', format: (n: number) => n + '×' },
		{ id: 'flat', label: 'Flat defense', format: numbers.format },
		{ id: 'mitigation', label: 'Mitigation', format: percent.format },
		{ id: 'phasing', label: 'Phasing', format: percent.format }
	] as const;
</script>

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
		<PocketHeader title="Build stats" character="Savior (Sword)">{context}</PocketHeader>
		<Tabs.Root value="stats" class="min-h-0 flex-1 gap-0 px-(--sheet-pad)">
			<Tabs.List class="pocket-tabs" aria-label="Stats and defenses">
				<Tabs.Trigger value="stats"><FlaskConicalIcon />Buffed stats</Tabs.Trigger>
				<Tabs.Trigger value="defense"><ShieldIcon />Defenses</Tabs.Trigger>
			</Tabs.List>
			<Tabs.Content value="stats" class="min-h-0 overflow-y-auto pb-5">
				<p>{#if count}{count} active {count === 1 ? 'buff' : 'buffs'}. Bonuses are included in each total.{:else}No active buffs. These are your base stats.{/if}</p>
				<table>
					<caption class="sr-only">Buffed stats and individual bonuses</caption>
					<thead><tr><th>Stat</th><th>Flat</th><th>Percent</th></tr></thead>
					<tbody>
						{#each STAT_KEYS as key (key)}
							<tr>
								<th scope="row">{statLabels[key]}</th>
								{#each report.buffedStats[key] as value, index (index)}
									{const bonus = $derived(report.buffStats[key][index])}
									{const suffix = $derived(index === 1 ? '%' : '')}
									<td>
										{#if index === 1 && PERCENTLESS_STATS.has(key)}
											<span class="text-muted-foreground">—</span>
										{:else}
											{numbers.format(value)}{suffix}
											{#if bonus}
												<small class={{ 'text-negative': bonus < 0 }}><span class="sr-only">Bonus </span>{delta.format(bonus)}{suffix}</small>
											{/if}
										{/if}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</Tabs.Content>
			<Tabs.Content value="defense" class="min-h-0 overflow-y-auto pb-5">
				<p>Defense values for your selected target.</p>
				<table>
					<caption class="sr-only">Target defenses</caption>
					<thead><tr><th>Defense</th><th>Normal</th><th>Boss</th></tr></thead>
					<tbody>
						{#each defenses as row (row.id)}
							<tr>
								<th scope="row">{row.label}</th>
								<td>{row.format(report.defenses.normal[row.id])}</td>
								<td>{row.format(report.defenses.boss[row.id])}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</Tabs.Content>
		</Tabs.Root>
	</Sheet.Content>
</Sheet.Root>

<style>
	p { font-size: .84rem; color: var(--muted-foreground); padding-block: 1rem; }
	table { text-align: right; width: 100%; }
	thead { position: sticky; top: 0; background: var(--muted); color: var(--muted-foreground); font-size: .8125rem; }
	tr { border-bottom: 1px solid var(--border); }
	th, td { padding: .65rem .5rem; line-height: 1.2; }
	th { font-weight: 575; }
	th:first-child { text-align: left; }
	td { font: 525 .875rem/1.35 var(--font-mono); letter-spacing: -.04em; white-space: nowrap; }
	small { display: block; font-size: .75rem; }
	small:not(.text-negative) { color: var(--positive); }
	tbody tr:hover { background: var(--highlight); }
	@container sheet (width < 28rem) {
		th, td { padding-inline: .3rem; font-size: .8125rem; }
	}
	@container sheet (width < 22rem) {
		th, td { font-size: .75rem; padding-inline: .23rem; }
	}
</style>
