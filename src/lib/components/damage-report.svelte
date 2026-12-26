<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import CrownIcon from '@lucide/svelte/icons/crown';
	import InfoIcon from '@lucide/svelte/icons/info';
	import { formatDisplayIncrease } from '#lib/calculator/comparison-view.js';
	import { compactDamage, exactDamage, type DamageView } from '#lib/calculator/damage-view.js';
	import type { ClassArt } from '#lib/calculator/class-art.js';
	import type { calculateDashboard } from '#lib/calculator/model.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import PocketHeader from './pocket-header.svelte';
	import BuffMode from './buff-mode.svelte';
	import ClassPortrait from './class-portrait.svelte';
	import ChangeGem from './change-gem.svelte';
	import CombatPowerPanel from './combat-power-panel.svelte';

	let {
		art, view, report, comparingBoth, observeOutput, buffed = $bindable(), open = $bindable(), showBuffs, showAudit
	}: {
		art: ClassArt;
		observeOutput: Attachment<HTMLElement>;
		view: DamageView;
		report: ReturnType<typeof calculateDashboard>;
		comparingBoth: boolean;
		buffed: boolean;
		open: boolean;
		showBuffs?: () => void;
		showAudit: () => void;
	} = $props();

	const columns = ['base', 'a', 'b'] as const;
</script>

{#snippet margin(compact = false)}
	{#if comparingBoth && view.gainMargin}
		<span class="gain-margin" title="Difference in weighted damage gain, in percentage points">
			<span class="sr-only">Weighted gain, {view.gainMargin}</span>
			<span aria-hidden="true">
				{#if view.gainLeader === 'tie'}
					Even
				{:else}
					{#if compact}{view.gainLeader.toUpperCase()}{:else}leads{/if}
					by {view.gainGap} pp
				{/if}
			</span>
		</span>
	{/if}
{/snippet}

{#snippet gains()}
	<div class="report-head">
		<h2>Damage gain</h2>
		<BuffMode bind:buffed />
	</div>
	{#each view.bars as bar (bar.id)}
		<div class="gain" data-panel={bar.id}>
			<div>
				<ChangeGem side={bar.id} /> {bar.label}
				{#if bar.id === view.gainLeader || (bar.id === 'a' && view.gainLeader === 'tie')}
					{@render margin()}
				{/if}
				<b>{bar.value}</b>
			</div>
			<div class={['track', { negative: bar.negative }]}>
				<div class="fill" style:width={`${bar.width}%`}></div>
			</div>
		</div>
	{/each}
{/snippet}

{#snippet buffTable()}
	<table class="damage-table">
		<caption class="sr-only">Damage with and without buffs</caption>
		<thead><tr><th>Target</th><th>No buffs</th><th>Buffed</th><th>Gain</th></tr></thead>
		<tbody>
			{#each view.metrics as metric (metric.id)}
				<tr>
					<th scope="row">{metric.label}</th>
					<td title={exactDamage(report.raw.base[metric.id])}>{compactDamage(report.raw.base[metric.id])}</td>
					<td title={exactDamage(report.raw.buffed[metric.id])}>{compactDamage(report.raw.buffed[metric.id])}</td>
					<td class="text-positive">{formatDisplayIncrease(report.raw.buffIncrease[metric.id])}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/snippet}

{#snippet numbers()}
	<div class="report-head">
		<h2>Damage</h2>
		<Popover.Root>
			<Popover.Trigger class="help" aria-label="How damage is calculated"><InfoIcon /></Popover.Trigger>
			<Popover.Content align="end" class="max-w-[calc(100vw-2rem)] gap-1.5">
				<Popover.Title>Reading the numbers</Popover.Title>
				<Popover.Description>Average damage uses the boss weight in Combat. Damage gain averages the normal and boss percentage changes at that same weight. The bars compare the size of each gain or loss.</Popover.Description>
			</Popover.Content>
		</Popover.Root>
	</div>
	{#if view.hasChanges}
		<table class="damage-table">
			<caption class="sr-only">Damage by target, {view.mode.toLowerCase()}</caption>
			<thead><tr><th>Target</th><th>Base</th><th><span data-panel="a">A</span></th><th><span data-panel="b">B</span></th></tr></thead>
			<tbody>
				{#each view.metrics as metric (metric.id)}
					<tr>
						<th scope="row">{metric.label}</th>
						{#each columns as key (key)}
							{const value = $derived(view.damage[key][metric.id])}
							<td title={exactDamage(value)}>{compactDamage(value)}</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		{@render buffTable()}
	{/if}
{/snippet}

{#snippet breakdown()}
	{@render gains()}
	<div class="division">{@render numbers()}</div>
	<details class="division">
		<summary>Combat power <ChevronDownIcon /></summary>
		<CombatPowerPanel values={report.combatPower} />
	</details>
	{#if view.hasChanges}
		<details class="division">
			<summary>Gain by target <ChevronDownIcon /></summary>
			<table class="damage-table gains-table">
				<thead><tr><th>Target</th><th><span data-panel="a">A</span></th><th><span data-panel="b">B</span></th><th>A − B</th></tr></thead>
				<tbody>
					{#each view.metrics as metric (metric.id)}
						<tr>
							<th scope="row">{metric.label}</th>
							<td>{formatDisplayIncrease(view.gains.a[metric.id])}</td>
							<td>{formatDisplayIncrease(view.gains.b[metric.id])}</td>
							<td>{metric.delta}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<p class="mt-2 text-sm text-muted-foreground">The last column shows the difference in percentage points.</p>
		</details>
		<details class="division">
			<summary>Buff effect <ChevronDownIcon /></summary>
			{@render buffTable()}
		</details>
	{/if}
	<div class="report-actions">
		<button onclick={() => { open = false; showAudit(); }}><ListChecksIcon /> Stats and defenses</button>
		{#if showBuffs}
			<button onclick={() => { open = false; showBuffs?.(); }}><FlaskConicalIcon /> Edit buffs</button>
		{/if}
	</div>
{/snippet}

<aside aria-label="Damage results">
	<div class="card-wrap" id="output" {@attach observeOutput}>
		<button class="poster" aria-label={`${view.heading}, ${view.label} ${view.value}. View damage breakdown`}
			title={`${view.label} · ${view.exact} damage`} onclick={() => open = true}>
			<span class="burst"></span>
			<span class="hero"><ClassPortrait {art} banner /></span>
			<span class="ribbon"><CrownIcon /> {view.heading}</span>
			<span class="headline" aria-live="polite" aria-atomic="true">
				<strong>{view.label}</strong>
				{#key view.value}
					<span class={['amount', { long: view.value.length > 7 }]}>{view.value.slice(0,-1)}<span>{view.value.slice(-1)}</span></span>
				{/key}
			</span>
		</button>
		<button class="mini-gains" aria-label="Show damage and combat power" aria-describedby="gain-summary" onclick={() => open = true}>
			<span class="sr-only" id="gain-summary">{view.mode}, {view.bars[0].label} {view.bars[0].value}, {view.bars[1].label} {view.bars[1].value}. {comparingBoth ? view.gainMargin ?? '' : ''}</span>
			{#each view.bars as bar (bar.id)}
				<span class="mini-gain" data-panel={bar.id}><ChangeGem side={bar.id} /> {bar.id.toUpperCase()} <b>{bar.value}</b></span>
				{#if bar.id === 'a'}{@render margin(true)}{/if}
			{/each}
		</button>
	</div>
	<div class="tablet-report report">{@render gains()}</div>
	<div class="report desktop-report">{@render breakdown()}</div>
</aside>

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="overflow-y-auto pb-8 data-[side=right]:w-[min(100vw,28rem)] data-[side=right]:sm:max-w-none">
		<PocketHeader title="Damage" character={art}>{view.label} · {view.value}</PocketHeader>
		<div class="report mx-(--sheet-pad) border-t-2 border-foreground pt-5">{@render breakdown()}</div>
	</Sheet.Content>
</Sheet.Root>

<style>
	aside, .report, .card-wrap { min-width: 0; container-type: inline-size; }
	.poster {
		width: 100%;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		text-align: start;
		isolation: isolate;
		border-radius: 1.125rem;
		overflow: hidden;
		color: var(--pocket-ink);
		background-color: var(--pocket);
		height: clamp(11rem, 56.75cqw, 13.5rem);
		padding: 8.7cqw 0 0 6cqw;
		letter-spacing: -.02em;
		line-height: 1.25;
	}
	.poster:before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(#e55646 1.15px, transparent 1.3px) 0 0/6px 6px;
		mask-image: linear-gradient(100deg, transparent 10%, black 140%);
		z-index: -3;
	}
	.burst {
		position: absolute;
		z-index: -2;
		right: -19%;
		top: -12%;
		width: 75%;
		aspect-ratio: 1;
		background: #fff1be;
		clip-path: polygon(50% 0%,55% 25%,71% 3%,68% 29%,90% 15%,78% 37%,100% 36%,79% 49%,100% 59%,76% 61%,94% 82%,69% 70%,70% 98%,56% 76%,47% 100%,43% 77%,26% 95%,31% 70%,9% 83%,23% 61%,0 59%,23% 48%,0 34%,25% 37%,9% 16%,33% 28%,28% 3%,45% 23%);
		transform: rotate(12deg);
		transition: transform .5s ease-out;
	}
	.hero {
		position: absolute;
		inset: 2.5% -7% auto auto;
		width: 54%;
		aspect-ratio: 1;
		transform: rotate(2deg);
		filter: drop-shadow(0 2px 0 white) drop-shadow(2px 0 0 white) drop-shadow(-2px -1px 0 white) drop-shadow(3px 3px 0 #763c2773);
		z-index: -1;
		transition: transform .32s cubic-bezier(.2,1,.4,1);
	}
	@media (hover:hover) {
		.poster:hover .hero { transform: translate(-3%, -2%) rotate(-2deg) scale(1.045); }
		.poster:hover .burst { transform: rotate(23deg); }
	}
	.ribbon { display: flex; gap: .44rem; align-items: center; font-size: .875rem; font-weight: 645; }
	.ribbon :global(svg) { width: 1.25rem; height: 1.25rem; }
	.headline { display: grid; gap: .32rem; font-family: var(--font-display); letter-spacing: -.045em; margin-top: 6.4cqw; }
	.headline strong { font-size: 9.25cqw; font-weight: 760; line-height: 1.1; letter-spacing: -.04em; }
	.amount { font-size: 12.55cqw; font-weight: 775; line-height: 1.04; letter-spacing: -.035em; animation: bump .18s ease-out; }
	.amount span { font-size: .69em; margin-left: .04em; }
	.amount.long { font-size: 9.65cqw; }
	@keyframes bump { from { transform: translateY(.08em); opacity: .74; } }
	.desktop-report { padding: 1.625rem .1875rem 0; }
	.report-head, summary, .gain > div:first-child, .mini-gain {
		display: flex; align-items: center; gap: .5rem;
	}
	.report-head, summary { justify-content: space-between; }
	h2,summary { font-family: var(--font-display); font-weight: 685; font-size: 1.375rem; letter-spacing: -.025em; line-height: 1.3; }
	.report-head :global(svg),summary :global(svg) { width: 1.1rem; height: 1.1rem; }
	.gain { margin: 1.25rem 0; }
	.gain > div:first-child { font-weight: 565; font-size: .9375rem; flex-wrap: wrap; line-height: 1.4; row-gap: .1rem; }
	.gain b, .mini-gains b { margin-left: auto; color: var(--ink); font-variant-numeric: tabular-nums; }
	.gain b { font-size: 1rem; font-weight: 690; }
	.gain-margin {
		color: var(--muted-foreground);
		font-size: .8125rem;
		font-weight: 510;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.track { background: var(--secondary); border-radius: 3px; height: .625rem; margin-top: .625rem; overflow: hidden; }
	.fill { background: repeating-linear-gradient(90deg, transparent 0 6px,var(--background) 6px 8px), var(--ink); height: 100%; transition: width .25s ease; }
	.negative .fill { margin-left: auto; background: repeating-linear-gradient(115deg,transparent 0 4px,var(--background) 4px 6px),var(--ink); }
	.division { border-top: 1px solid var(--input); margin-top: 1.625rem; padding-top: 1.375rem; }
	.division + .division { margin-top: 1.25rem; padding-top: 1.25rem; }
	summary { list-style: none; }
	summary::-webkit-details-marker { display: none; }
	summary :global(svg) { transition: transform .18s; }
	summary:hover :global(svg) { transform: translateY(2px); }
	details[open] > summary :global(svg) { transform: rotate(180deg); }
	.damage-table { width: 100%; margin-top: .75rem; font-size: .875rem; font-weight: 535; text-align: right; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
	th,td { height: 2.12rem; font-weight: inherit; white-space: nowrap; }
	th:first-child { text-align: left; }
	thead { font-size: .8125rem; color: var(--muted-foreground); }
	thead span { display: inline-grid; place-items: center; width: 1.35rem; height: 1.35rem; color: var(--ink); background: color-mix(in srgb, var(--ink) 10%, transparent); font-weight: 710; border-radius: .4rem; }
	.report-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem; margin: 1.25rem -.35rem 0; }
	.report-actions button { display: flex; gap: .4rem; align-items: center; font-size: .85rem; font-weight: 560; color: var(--muted-foreground); border-radius: .45rem; padding: .6rem .35rem; }
	.report-actions button:hover { color: var(--foreground); background: var(--secondary); }
	.report-actions :global(svg) { width: 1rem; height: 1rem; }
	@container (width < 19.5rem) {
		.report-actions { gap: .1rem; }
		.report-actions button { font-size: .8rem; }
		.gain > div:first-child { gap: .3rem; font-size: .855rem; }
		.gain .gain-margin { font-size: .75rem; }
		.gain b { font-size: .88rem; }
	}
	.mini-gains, .tablet-report { display: none; }
	@container (width < 20.5rem) {
		.damage-table { font-size: .8125rem; }
		.gains-table { font-size: .75rem; }
		h2, summary { font-size: 1.2rem; }
	}
	@media (max-width: 68rem) {
		.desktop-report { display: none; }
		.card-wrap { display: flex; align-items: stretch; gap: 1.5rem; }
		.poster { width: 52%; height: 8rem; padding: 1.3rem; justify-content: center; gap: .75rem; }
		.hero { right: -1%; top: -6%; width: 9.7rem; }
		.burst { width: 13rem; top: -30%; right: -9%; }
		.headline { margin: 0; display: flex; align-items: baseline; gap: .75rem; }
		.headline strong { font-size: 1.45rem; }
		.amount,.amount.long { font-size: 1.875rem; }
		.mini-gains { display: flex; justify-content: space-around; align-items: center; flex: 1; font-size: .9375rem; font-weight: 610; gap: .8rem; }
	}
	@media (min-width: 53.001rem) and (max-width: 68rem) {
		aside { display: grid; grid-template-columns: 1.12fr 1fr; gap: 1.5rem; padding-bottom: .65rem; border-bottom: 1px solid var(--border); }
		.tablet-report { display: block; }
		.mini-gains { display: none; }
		.poster { width: 100%; }
		.gain { margin: .62rem 0 0; }
		.track { margin-top: .32rem; height: .46rem; }
		.headline { flex-direction: column; gap: 0; align-items: flex-start; }
	}
	@media (max-width: 53rem) {
		.card-wrap { display: block; }
		.poster { width: 100%; height: 6.875rem; padding: 1.125rem 0 0 1rem; border-radius: .75rem; justify-content: flex-start; gap: 1rem; }
		.hero { width: 8.125rem; height: 8.125rem; right: 0; top: 0; transform: none; }
		.burst { width: 12rem; top: -2.25rem; right: -1.875rem; }
		.ribbon { font-size: .8125rem; }
		.headline strong { font-size: 1.32rem; }
		.amount,.amount.long { font-size: 1.625rem; }
		.mini-gains { border-bottom: 1px solid var(--border); min-height: 2.8rem; font-size: .875rem; width: 100%; flex-wrap: wrap; gap: .25rem; padding: .48rem 0; }
		.mini-gains .gain-margin { font-size: .75rem; }
		.mini-gain { gap: .4rem; }
	}
	@media (max-width: 23rem) {
		.poster { gap: .5rem; padding-top: .85rem; }
		.headline { flex-direction: column; gap: 0; }
		.headline strong { font-size: 1.14rem; }
		.amount, .amount.long { font-size: 1.52rem; }
		.mini-gains { font-size: .8125rem; }
		.mini-gain { gap: .25rem; --gem-size: 1rem; }
	}
</style>
