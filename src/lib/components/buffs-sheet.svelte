<script lang="ts">
	import type { Snippet } from 'svelte';
	import EraserIcon from '@lucide/svelte/icons/eraser';
	import SearchIcon from '@lucide/svelte/icons/search';
	import SearchXIcon from '@lucide/svelte/icons/search-x';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import XIcon from '@lucide/svelte/icons/x';
	import {
		buffs,
		formatBuffStats,
		STAT_LABELS,
		setChoiceBuff,
		setSingleBuff,
		toggleBuffTier,
		type NumericStats,
		type SelectedBuffs,
		type StatKey
	} from '$lib/calculator/model.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Checkbox } from '$lib/components/ui/checkbox/index.js';
	import * as Empty from '$lib/components/ui/empty/index.js';
	import * as Field from '$lib/components/ui/field/index.js';
	import * as InputGroup from '$lib/components/ui/input-group/index.js';
	import * as NativeSelect from '$lib/components/ui/native-select/index.js';
	import * as Sheet from '$lib/components/ui/sheet/index.js';

	type Props = {
		open?: boolean;
		selected: SelectedBuffs;
		activeCount: number;
		marker?: Snippet;
		average: string;
		gain: string;
		onChange: (next: SelectedBuffs) => void;
		onOpenChange?: (open: boolean) => void;
	};

	let { open = $bindable(false), selected, activeCount, marker, average, gain, onChange, onOpenChange }: Props = $props();

	type BuffGroup = Record<string, Partial<NumericStats>>;
	const number = new Intl.NumberFormat('en-US', { signDisplay: 'always' });

	function buffInfo(stats: Partial<NumericStats>) {
		const effects = Object.entries(stats).map(([key, [flat, percent]]) => ({
			label: STAT_LABELS[key as StatKey].replace(/ (\w)/g, (word) => word.toLowerCase()),
			value: [flat && number.format(flat), percent && number.format(percent) + '%'].filter(Boolean).join(' / ')
		}));
		return { detail: formatBuffStats(stats), effects };
	}

	const catalog = buffs as unknown as Record<string, Record<string, BuffGroup>>;
	const cleared = toggleBuffTier({}, 'Clear');
	const tiers = Object.entries(catalog).map(([name, { single, ...choices }]) => ({
		name,
		preset: toggleBuffTier(cleared, name)[name],
		singles: Object.entries(single).map(([label, stats]) => ({ label, ...buffInfo(stats) })),
		choices: Object.entries(choices).map(([label, options]) => ({
			label,
			options: Object.entries(options).map(([name, stats]) => ({ name, ...buffInfo(stats) }))
		}))
	}));

	const id = $props.id();
	let searchInput = $state<HTMLInputElement | null>(null);
	let title = $state<HTMLElement | null>(null);
	let list: HTMLDivElement;
	let query = $state('');
	let tierFilter = $state('');
	let activeOnly = $state(false);
	let undo = $state.raw<{ before: SelectedBuffs; after: string } | null>(null);

	const terms = $derived(query.trim().toLowerCase().replaceAll(',', '').split(/\s+/));

	function matches(...values: string[]) {
		const text = values.join(' ').toLowerCase();
		return terms.every((term) => text.includes(term));
	}

	const results = $derived.by(() => {
		return tiers.filter(({ name }) => !tierFilter || tierFilter === name).map((tier) => {
			const current = selected[tier.name];
			const checked = current.single as Record<string, boolean>;
			const singles = tier.singles.map((item) => ({ ...item, active: checked[item.label] }));
			const choices = tier.choices.map((group) => {
				const value = current[group.label] as string;
				const option = group.options.find((item) => item.name === value);
				const matching = group.options.filter((item) =>
					matches(tier.name, group.label, item.name, item.detail)
				);
				return { ...group, value, option, matching, filtered: matching.length !== group.options.length };
			});
			return {
				...tier,
				presetActive: JSON.stringify(current) === JSON.stringify(tier.preset),
				count: singles.filter((item) => item.active).length + choices.filter((group) => group.option).length,
				singles: singles.filter((item) =>
					(!activeOnly || item.active) && matches(tier.name, item.label, item.detail)
				),
				choices: choices.filter((group) => group.matching.length &&
					(!activeOnly || (group.option && group.matching.includes(group.option)))
				)
			};
		}).filter((tier) => tier.singles.length || tier.choices.length);
	});

	function resetFilters() {
		tierFilter = '';
		activeOnly = false;
		query = '';
	}

	function resetPosition() {
		list.scrollTop = 0;
	}

	function changeOpen(next: boolean) {
		if (!next) {
			resetFilters();
			undo = null;
		}
		onOpenChange?.(next);
	}

	function replaceBuffs(next: SelectedBuffs) {
		// Only offer Undo while the live build still has the selection we applied.
		undo = { before: selected, after: JSON.stringify(next) };
		onChange(next);
	}
</script>

{#snippet effects(id: string, items: ReturnType<typeof buffInfo>['effects'])}
	<span {id} class="effects">
		{#each items as item (item.label)}
			<span>{item.label} <b>{item.value}</b></span>
		{/each}
	</span>
{/snippet}

<Sheet.Root bind:open onOpenChange={changeOpen}>
	<Sheet.Content
		side="right"
		class="data-[side=right]:w-[min(100vw,48rem)] data-[side=right]:sm:max-w-none"
		data-collaboration-target="buffs"
		onOpenAutoFocus={(event) => {
			if (title && window.matchMedia('(pointer: coarse)').matches) {
				event.preventDefault();
				title.focus();
			}
		}}
	>
		<Sheet.Header class="shrink-0 px-4 pb-3 pr-14 pt-5 sm:px-6 sm:pr-16">
			<div class="flex flex-wrap items-center gap-2">
				<Sheet.Title bind:ref={title} tabindex={-1}>Buffs</Sheet.Title>
				<span class="active-count" aria-live="polite"><Badge variant="secondary">{activeCount} active</Badge></span>
				{@render marker?.()}
			</div>
			<Sheet.Description>Buffed base average <strong class="font-semibold text-foreground tabular-nums">{average}</strong> <span class="text-positive tabular-nums">({gain})</span></Sheet.Description>
		</Sheet.Header>

		<Field.Group class="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 pb-3 sm:grid-cols-[1fr_9rem_auto] sm:px-6 sm:pb-5">
			<Field.Field class="col-span-full min-w-0 sm:col-span-1">
				<InputGroup.Root class="rounded-md">
					<InputGroup.Input
						bind:ref={searchInput}
						bind:value={query}
						aria-label="Search buffs by name or stat"
						placeholder="Search by name or stat"
						oninput={resetPosition}
						autocomplete="off"
					/>
					<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
					{#if query}
						<InputGroup.Addon align="inline-end">
							<InputGroup.Button
								size="icon-xs"
								aria-label="Clear search"
								onclick={() => { query = ''; resetPosition(); searchInput?.focus(); }}
							>
								<XIcon />
							</InputGroup.Button>
						</InputGroup.Addon>
					{/if}
				</InputGroup.Root>
			</Field.Field>
			<Field.Field class="min-w-0">
				<NativeSelect.Root aria-label="Filter by tier" bind:value={tierFilter} onchange={resetPosition}>
					<NativeSelect.Option value="">All tiers</NativeSelect.Option>
					{#each tiers as tier (tier.name)}
						<NativeSelect.Option value={tier.name}>{tier.name}</NativeSelect.Option>
					{/each}
				</NativeSelect.Root>
			</Field.Field>
			<Field.Field orientation="horizontal" class="gap-2">
				<Checkbox id="{id}-active" class="size-5 after:pointer-events-none" bind:checked={activeOnly} onCheckedChange={resetPosition} />
				<Field.Label for="{id}-active" class="cursor-pointer py-2">Active only</Field.Label>
			</Field.Field>
		</Field.Group>

		<div bind:this={list} class="buff-list flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-6">
			{#each results as tier (tier.name)}
				<Field.Set class="min-w-0 gap-3" aria-labelledby="{id}-{tier.name}">
					<Field.Legend class="mb-0 w-full">
						<span class="tier-bar flex flex-wrap items-center gap-2">
							<span class="mr-auto flex items-center gap-2">
								<span id="{id}-{tier.name}" class="tier-name">{tier.name}</span>
								<span class="text-xs text-muted-foreground tabular-nums max-[23rem]:sr-only">{tier.count} active</span>
							</span>
							{#if !query.trim() && !activeOnly}
								<Button
									size="sm"
									variant="ghost"
									aria-label="Clear {tier.name} buffs"
									disabled={!tier.count}
									onclick={() => replaceBuffs({ ...selected, [tier.name]: cleared[tier.name] })}
								>Clear</Button>
								<Button
									size="sm"
									variant="secondary"
									aria-label={tier.choices.length ? `Use preset for ${tier.name}` : `Select all ${tier.name} buffs`}
									disabled={tier.presetActive}
									onclick={() => replaceBuffs({ ...selected, [tier.name]: tier.preset })}
								>{tier.choices.length ? 'Use preset' : 'Select all'}</Button>
							{/if}
						</span>
					</Field.Legend>

					{#if tier.singles.length}
						<Field.Group class="grid grid-cols-1 gap-y-0 sm:grid-cols-2 sm:gap-x-5">
							{#each tier.singles as item (item.label)}
								{@const key = [id, tier.name, item.label].join('-').replaceAll(' ', '-')}
								<Field.Field
									orientation="horizontal"
									class="buff-row min-w-0 items-start gap-2.5 border-b pl-2 transition-colors"
								>
									<Checkbox
										id={key}
										class="mt-3 size-5 after:pointer-events-none"
										checked={item.active}
										aria-labelledby="{key}-title"
										aria-describedby="{key}-stats"
										onCheckedChange={(value) => replaceBuffs(setSingleBuff(selected, tier.name, item.label, value))}
									/>
									<Field.Label for={key} class="min-w-0 cursor-pointer flex-col items-start gap-1 py-3 pr-2">
										<span id="{key}-title" class="font-semibold">{item.label}</span>
										{@render effects(key + '-stats', item.effects)}
									</Field.Label>
								</Field.Field>
							{/each}
						</Field.Group>
					{/if}

					{#if tier.choices.length}
						<Field.Group class="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2 sm:gap-x-5">
							{#each tier.choices as group (group.label)}
								{@const key = [id, tier.name, group.label].join('-').replaceAll(' ', '-')}
								<Field.Field class="min-w-0 gap-1.5">
									<Field.Label for={key}>{group.label}</Field.Label>
									<NativeSelect.Root
										id={key}
										value={group.value}
										aria-describedby={group.option ? key + '-stats' : undefined}
										onchange={(event) => replaceBuffs(setChoiceBuff(selected, tier.name, group.label, event.currentTarget.value))}
									>
										<NativeSelect.Option value="None">None</NativeSelect.Option>
										{#if group.option && !group.matching.includes(group.option)}
											<NativeSelect.Option value={group.option.name}>{group.option.name}</NativeSelect.Option>
										{/if}
										{#each group.matching as item (item.name)}
											<NativeSelect.Option value={item.name}>{item.name}</NativeSelect.Option>
										{/each}
									</NativeSelect.Root>
									{#if group.option}
										{@render effects(key + '-stats', group.option.effects)}
									{/if}
									{#if group.filtered && (!group.option || !group.matching.includes(group.option))}
										{#if group.matching.length <= 2}
											{#each group.matching as match (match.name)}
												<Button
													size="sm"
													variant="secondary"
													onclick={() => {
														replaceBuffs(setChoiceBuff(selected, tier.name, group.label, match.name));
														document.getElementById(key)?.focus();
													}}
												>Choose {match.name}</Button>
											{/each}
										{:else}
											<span class="text-sm text-muted-foreground">{group.matching.length} matching options</span>
										{/if}
									{/if}
								</Field.Field>
							{/each}
						</Field.Group>
					{/if}
				</Field.Set>
			{:else}
				<Empty.Root>
					<Empty.Header>
						<Empty.Media variant="icon"><SearchXIcon /></Empty.Media>
						<Empty.Title>{activeOnly && !activeCount ? 'No active buffs' : 'No matching buffs'}</Empty.Title>
						<Empty.Description>
							{activeOnly && !activeCount ? 'Show all buffs to pick one.' : 'Try a different name, stat or tier.'}
						</Empty.Description>
					</Empty.Header>
					<Button variant="outline" onclick={() => { resetFilters(); searchInput?.focus(); }}>Show all buffs</Button>
				</Empty.Root>
			{/each}
		</div>

		<Sheet.Footer class="shrink-0 flex-row flex-wrap items-center border-t px-4 py-3 sm:px-6 sm:py-4">
			<Button variant="ghost" disabled={!activeCount} onclick={() => replaceBuffs(cleared)}>
				<EraserIcon data-icon="inline-start" />
				Clear all<span class="sr-only"> {activeCount} active buffs</span>
			</Button>
			{#if undo && JSON.stringify(selected) === undo.after}
				{@const before = undo.before}
				<Button variant="outline" onclick={() => { onChange(before); undo = null; }}>
					<Undo2Icon data-icon="inline-start" />
					Undo
				</Button>
			{/if}
			<Sheet.Close>
				{#snippet child({ props })}
					<Button {...props} class="ml-auto sm:px-6">Done</Button>
				{/snippet}
			</Sheet.Close>
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>

<style>
	.active-count :global([data-slot='badge']) {
		background: var(--pocket);
		color: var(--pocket-ink);
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}

	.tier-bar {
		border-top: 2px solid var(--foreground);
		border-bottom: 1px solid var(--border);
		padding: .625rem 0;
	}

	.tier-name {
		font: 680 1.125rem/1.2 var(--font-display);
		letter-spacing: -.025em;
	}

	.effects {
		display: flex;
		flex-wrap: wrap;
		gap: .125rem .75rem;
		color: var(--muted-foreground);
		font-size: .8125rem;
		line-height: 1.5;
		font-weight: 450;
	}

	.effects b {
		white-space: nowrap;
		color: var(--foreground);
		font: 520 .8125rem/1.5 var(--font-mono);
		letter-spacing: -.035em;
	}

	/* Avoid inline-size containment collapsing the grid inside a flex fieldset on resize. */
	.buff-list :global([data-slot='field-group']) {
		container-type: normal;
	}

	.buff-list :global(.buff-row:is(:hover, :focus-within)) {
		background: var(--highlight);
		box-shadow: inset 3px 0 var(--ring);
	}
</style>
