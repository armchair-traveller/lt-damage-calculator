<script lang="ts">
	import { onDestroy } from 'svelte';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import MinusIcon from '@lucide/svelte/icons/minus';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import PercentIcon from '@lucide/svelte/icons/percent';
	import CrosshairIcon from '@lucide/svelte/icons/crosshair';
	import { calculateEquivalenceTables, STAT_KEYS, type CalculatorState, type StatKey } from '#lib/calculator/model.js';
	import { Button } from './ui/button/index.js';
	import { Input } from './ui/input/index.js';
	import * as Sheet from './ui/sheet/index.js';
	import * as Tabs from './ui/tabs/index.js';
	import PocketHeader from './pocket-header.svelte';
	import BuffMode from './buff-mode.svelte';

	let { open = $bindable(), buffed = $bindable(), calculator, statLabels, context }: {
		open: boolean;
		buffed: boolean;
		calculator: CalculatorState;
		statLabels: Record<StatKey, string>;
		context: string;
	} = $props();

	const formatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	const modes = [
		{ id: 'damage', label: 'Damage %', input: 'Damage increase', icon: PercentIcon, step: 0.5 },
		{ id: 'critical', label: 'Critical', input: 'Critical damage', icon: CrosshairIcon, step: 10 }
	] as const;
	let tab = $state('damage');
	let goals = $state<Record<'damage' | 'critical', number | undefined>>({ damage: 1, critical: 10 });
	const active = $derived(tab === 'damage' ? 'damage' : 'critical');
	const valid = $derived(Number.isFinite(goals[active]));
	const results = $derived(calculateEquivalenceTables(calculator, {
		perc: goals.damage ?? 0, critical: goals.critical ?? 0
	}, buffed));
	const rows = $derived(tab === 'damage' ? results.percent : results.critical);
	let copied = $state('');
	let notice = $state('');
	let timer: ReturnType<typeof setTimeout>;
	onDestroy(() => clearTimeout(timer));

	function stepBy(step: number) {
		goals[active] = Number(((goals[active] ?? 0) + step).toFixed(8));
	}

	async function copyValue(id: string, label: string, value: string) {
		clearTimeout(timer);
		try {
			await navigator.clipboard.writeText(value);
			copied = id;
			const formatted = formatter.format(Number(value.replace('%', '')));
			notice = `Copied ${formatted}${value.endsWith('%') ? '%' : ''} · ${label}`;
		} catch {
			copied = '';
			notice = 'Clipboard unavailable. Select the number to copy it.';
		}
		timer = setTimeout(() => { copied = ''; notice = ''; }, 1800);
	}
</script>

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
		<PocketHeader title="Stat values" character="Archmage">{context}</PocketHeader>
		<Tabs.Root bind:value={tab} class="min-h-0 flex-1 gap-0 px-(--sheet-pad)">
			<div class="mode-row">
				<Tabs.List class="pocket-tabs" aria-label="Compare against">
					{#each modes as mode (mode.id)}
						<Tabs.Trigger value={mode.id}><mode.icon />{mode.label}</Tabs.Trigger>
					{/each}
				</Tabs.List>
				<BuffMode bind:buffed />
			</div>
			{#each modes as mode (mode.id)}
				{const isDamage = $derived(mode.id === 'damage')}
				{const id = $derived(isDamage ? 'sheet-eq-percent' : 'sheet-eq-critical')}
				<Tabs.Content value={mode.id} class="flex min-h-0 flex-col">
					<div class="goal">
						<div>
							<label for={id}>{mode.input}</label>
							<p class="detail" aria-live="polite">
								{#if !valid}
									Enter a number
								{:else if isDamage}
									From your base stats
								{:else}
									Flat · <b>{results.criticalIncrease.toFixed(5)}%</b> damage
								{/if}
							</p>
						</div>
						<div class="stepper">
							<Button variant="ghost" size="icon" aria-label={`Decrease ${mode.input.toLowerCase()} by ${mode.step}`} onclick={() => stepBy(-mode.step)}><MinusIcon /></Button>
							<div class={['quantity', { percent: isDamage }]}
								style:--digits={String(goals[mode.id] ?? '').length}>
								<Input {id} step="any" type="number" inputmode="decimal" bind:value={goals[mode.id]}
									onfocus={(event) => event.currentTarget.select()}
									onkeydown={(event) => {
										if (event.key === 'Enter') event.currentTarget.blur();
										if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
											event.preventDefault();
											stepBy(event.key === 'ArrowUp' ? mode.step : -mode.step);
										}
									}} />
								{#if isDamage}<span aria-hidden="true">%</span>{/if}
							</div>
							<Button variant="ghost" size="icon" aria-label={`Increase ${mode.input.toLowerCase()} by ${mode.step}`} onclick={() => stepBy(mode.step)}><PlusIcon /></Button>
						</div>
					</div>
					<p class="explanation">Each value has the same effect on its own.</p>
					<div class="scroll-area">
						<table>
							<caption class="sr-only">Equivalent flat and percentage increases by stat</caption>
							<thead><tr><th>Stat</th><th>Flat needed</th><th>% needed</th></tr></thead>
							<tbody>
								{#each STAT_KEYS as key (key)}
									<tr>
										<th scope="row">{statLabels[key]}</th>
										{#each rows[key] as text, index (index)}
											{const cell = $derived(key + index)}
											{const value = $derived(Number(text.replace('%', '')))}
											{const label = $derived(statLabels[key] + (index ? ' percent' : ' flat'))}
											<td>
												{#if valid && Number.isFinite(value)}
													<button class={{ copied: copied === cell }} title={`Copy ${text}`}
														aria-label={`Copy ${label}, ${text}`} onclick={() => copyValue(cell, label, text)}>
														{#if copied === cell}<CheckIcon />{/if}
														{formatter.format(value)}{index ? '%' : ''}
													</button>
												{:else}
													<span class="dash" title="No equivalent value">—</span>
												{/if}
											</td>
										{/each}
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</Tabs.Content>
			{/each}
		</Tabs.Root>
		<div class="copy-tip" role="status">
			{#if notice}
				{#if copied}<CheckIcon />{/if}{notice}
			{:else}
				<CopyIcon /> Select a number to copy it.
			{/if}
		</div>
	</Sheet.Content>
</Sheet.Root>

<style>
	.mode-row, .goal, .stepper, .copy-tip { display: flex; align-items: center; }
	.mode-row, .goal { justify-content: space-between; gap: .6rem; }
	.mode-row { border-top: 2px solid var(--foreground); border-bottom: 1px solid var(--border); }
	.mode-row :global(.pocket-tabs) { border: none; }
	.mode-row :global(.buff-mode) { margin-inline: 0; padding-inline: .1rem; }
	.goal { padding: 1rem 0 .78rem; }
	.goal label { display: block; font: 700 1.35rem/1.12 var(--font-display); letter-spacing: -.035em; }
	.detail, .explanation, .copy-tip { color: var(--muted-foreground); font-size: .8125rem; line-height: 1.42; }
	.detail { margin-top: .25rem; font-variant-numeric: tabular-nums; }
	.detail b { font-weight: 640; color: var(--foreground); }
	.explanation { padding-bottom: .65rem; }
	.stepper {
		flex: none;
		background: var(--card);
		border: 1px solid var(--input);
		border-radius: .7rem;
		padding: .12rem;
		box-shadow: var(--control-shadow);
	}
	.stepper:has(:global(input:focus)) { border-color: var(--ring); box-shadow: 0 0 0 3px color-mix(in srgb,var(--pocket) 30%,transparent); }
	.quantity { position: relative; }
	.quantity :global(input) {
		width: 5.75rem;
		border: 0;
		padding: 0 .25rem;
		font: 655 1.125rem var(--font-mono);
		letter-spacing: -.05em;
		text-align: center;
		box-shadow: none;
		background: transparent;
	}
	.percent { font: 655 1.125rem var(--font-mono); }
	.percent :global(input) { padding-left: 0; padding-right: 1.05em; }
	.percent span {
		position: absolute;
		left: min(calc(50% - .3em + var(--digits) * .46ch), 100% - .95em);
		top: 50%;
		transform: translateY(-50%);
		font-weight: 540;
		pointer-events: none;
		color: var(--muted-foreground);
	}
	.scroll-area { overflow: auto; overscroll-behavior: contain; scroll-padding-top: 2.4rem; scrollbar-width: thin; }
	table { width: 100%; text-align: right; }
	thead th { position: sticky; top: 0; z-index: 1; padding: 0 .55rem; height: 2.35rem; font-size: .8125rem; color: var(--muted-foreground); background: var(--muted); box-shadow: inset 0 -1px var(--border); }
	th { font-weight: 575; }
	th:first-child { text-align: left; padding-inline: .55rem .15rem; line-height: 1.2; }
	tbody tr { border-bottom: 1px solid var(--border); transition: background .14s; }
	tbody tr:nth-child(7), tbody tr:nth-child(11) { border-top: 2px solid var(--border); }
	td { height: clamp(2.2rem, calc((100dvh - 22rem) / 14), 2.65rem); font: 530 .875rem/1 var(--font-mono); letter-spacing: -.045em; }
	td button { width: 100%; height: 100%; text-align: right; padding: .5rem .55rem; position: relative; user-select: text; }
	td button:focus-visible { outline-offset: -2px; }
	td button :global(svg) { position: absolute; width: .85rem; height: .85rem; left: .15rem; top: calc(50% - .425rem); }
	.dash { color: var(--quiet); padding-inline-end: .55rem; }
	@media (hover: hover) {
		tbody tr:hover { background: var(--muted); }
		td button:hover { background: var(--highlight); }
	}
	td button.copied { background: var(--highlight); color: var(--positive); }
	.copy-tip { justify-content: center; gap: .42rem; flex-shrink: 0; border-top: 1px solid var(--border); padding: .82rem var(--sheet-pad) max(.82rem,env(safe-area-inset-bottom)); }
	@media (max-height: 30rem) {
		.scroll-area { overflow: visible; }
	}
	.copy-tip :global(svg) { width: .9rem; height: .9rem; }
	@container sheet (width < 28rem) {
		.goal label { font-size: 1.2rem; }
		.quantity :global(input) { width: 4.45rem; }
		.mode-row :global(.pocket-tabs svg) { display: none; }
		.mode-row :global(.buff-mode) { font-size: .8125rem; }
		th, td { font-size: .8125rem; }
		th:first-child { padding-left: .3rem; }
		thead th, td button { padding-inline: .35rem; }
		td button :global(svg) { display: none; }
	}
	@container sheet (width < 22rem) {
		.goal label { font-size: 1.08rem; }
		.goal { gap: .25rem; }
		.detail, .explanation, .mode-row :global(.buff-mode), thead th { font-size: .75rem; }
		.mode-row :global(.buff-mode) { gap: .1rem; }
		.stepper :global(button) { width: 1.86rem; }
		td { font-size: .75rem; }
	}
</style>
