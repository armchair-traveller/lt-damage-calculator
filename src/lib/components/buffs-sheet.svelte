<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { RadioGroup, Select } from 'bits-ui';
	import BookOpenIcon from '@lucide/svelte/icons/book-open';
	import CheckIcon from '@lucide/svelte/icons/check';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ChevronUpIcon from '@lucide/svelte/icons/chevron-up';
	import CrownIcon from '@lucide/svelte/icons/crown';
	import EraserIcon from '@lucide/svelte/icons/eraser';
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import FlaskConicalOffIcon from '@lucide/svelte/icons/flask-conical-off';
	import FlaskRoundIcon from '@lucide/svelte/icons/flask-round';
	import LayersIcon from '@lucide/svelte/icons/layers';
	import PartyPopperIcon from '@lucide/svelte/icons/party-popper';
	import Redo2Icon from '@lucide/svelte/icons/redo-2';
	import SearchIcon from '@lucide/svelte/icons/search';
	import SearchXIcon from '@lucide/svelte/icons/search-x';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import UsersRoundIcon from '@lucide/svelte/icons/users-round';
	import XIcon from '@lucide/svelte/icons/x';
	import {
		buffs,
		formatBuffStats,
		setChoiceBuff,
		setSingleBuff,
		toggleBuffTier,
		type NumericStats,
		type SelectedBuffs,
		type StatKey
	} from '#lib/calculator/model.js';
	import { statMatches } from '#lib/calculator/stat-editor.js';
	import PocketHeader from '#lib/components/pocket-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';

	type Props = {
		open?: boolean;
		selected: SelectedBuffs;
		activeCount: number;
		statLabels: Record<StatKey, string>;
		marker?: Snippet;
		average: string;
		gain: string;
		onChange: (next: SelectedBuffs) => void;
		onOpenChange?: (open: boolean) => void;
	};
	let { open = $bindable(false), selected, activeCount, statLabels, marker, average, gain, onChange, onOpenChange }: Props = $props();

	type BuffGroup = Record<string, Partial<NumericStats>>;
	const number = new Intl.NumberFormat('en-US', { signDisplay: 'always' });
	const icons: Record<string, typeof FlaskConicalIcon> = {
		Minimal: FlaskConicalIcon, Midterm: FlaskRoundIcon, Maxed: CrownIcon,
		Event: PartyPopperIcon, Party: UsersRoundIcon, Skillbooks: BookOpenIcon
	};

	function buffInfo(name: string, stats: Partial<NumericStats>) {
		const effects = Object.entries(stats).map(([key, [flat, percent]]) => ({
			key: key as StatKey,
			value: [flat && number.format(flat), percent && number.format(percent) + '%'].filter(Boolean).join(' / ')
		}));
		return { name, detail: formatBuffStats(stats), effects };
	}
	type Buff = ReturnType<typeof buffInfo>;
	const catalog = buffs as unknown as Record<string, Record<string, BuffGroup>>;
	const cleared = toggleBuffTier({}, 'Clear');
	const tiers = Object.entries(catalog).map(([name, { single, ...choices }]) => ({
		name,
		icon: icons[name] ?? FlaskConicalIcon,
		preset: toggleBuffTier(cleared, name)[name],
		singles: Object.entries(single).map(([name, stats]) => buffInfo(name, stats)),
		choices: Object.entries(choices).map(([label, options]) => ({
			label,
			options: Object.entries(options).map(([name, stats]) => buffInfo(name, stats))
		}))
	}));

	const id = $props.id();
	const buffControl = '[role=checkbox], [data-select-trigger]';
	const narrow = new MediaQuery('(max-width: 38rem)');
	const touch = new MediaQuery('(pointer: coarse)');
	let searchInput = $state<HTMLInputElement | null>(null);
	let searchButton = $state<HTMLButtonElement | null>(null);
	let title = $state<HTMLHeadingElement | null>(null);
	let undoButton = $state<HTMLButtonElement | null>(null);
	let redoButton = $state<HTMLButtonElement | null>(null);
	let list: HTMLDivElement;
	let query = $state('');
	let searchOpen = $state(false);
	let tierFilter = $state('All tiers');
	let scope = $state('all');
	const activeOnly = $derived(scope === 'active');
	const terms = $derived(query.toLowerCase().replaceAll(',', '').trim().split(/\s+/).filter(Boolean));

	function matches(item: Buff, tier: string, group = '') {
		if (!terms.length) return true;
		const text = [tier, group, item.name, item.detail].join(' ').toLowerCase();
		return terms.every((term) => text.includes(term) || item.effects.some(({ key }) => statMatches(key, '', term)));
	}

	const counts = $derived(tiers.map(({ name, singles, choices }) => {
		const current = selected[name];
		const checked = current.single as Record<string, boolean>;
		const count = singles.filter((item) => checked[item.name]).length +
			choices.filter((group) => current[group.label] !== 'None').length;
		return { name, count };
	}));
	const results = $derived(tiers.flatMap((tier, index) => {
		if (tierFilter !== 'All tiers' && tierFilter !== tier.name) return [];
		const current = selected[tier.name];
		const checked = current.single as Record<string, boolean>;
		const singles = tier.singles.filter((item) =>
			(!activeOnly || checked[item.name]) && matches(item, tier.name)
		);
		const choices = tier.choices.flatMap((group) => {
			const value = current[group.label] as string;
			const option = group.options.find((item) => item.name === value);
			const matching = group.options.filter((item) => matches(item, tier.name, group.label));
			if (!matching.length || (activeOnly && (!option || !matching.includes(option)))) return [];
			// Keep the current choice visible even when a search matches a different option.
			const alternatives = option && !matching.includes(option) ? [option, ...matching] : matching;
			const suggestions = matching.length < group.options.length && (!option || !matching.includes(option))
				? matching : [];
			return [{ label: group.label, value, option, alternatives, suggestions }];
		});
		if (!singles.length && !choices.length) return [];
		return [{
			...tier, singles, choices, checked, count: counts[index].count,
			presetActive: JSON.stringify(current) === JSON.stringify(tier.preset)
		}];
	}));
	const resultCount = $derived(results.reduce((n, tier) => n + tier.singles.length + tier.choices.length, 0));

	function resetFilters() {
		tierFilter = 'All tiers';
		scope = 'all';
		query = '';
		searchOpen = false;
	}

	function resetPosition() {
		list.scrollTop = 0;
	}

	async function findBuff() {
		searchOpen = true;
		await tick();
		searchInput?.select();
	}

	async function closeSearch() {
		query = '';
		searchOpen = false;
		resetPosition();
		await tick();
		(searchButton ?? searchInput)?.focus();
	}

	// Discard the local history when the shared build changes elsewhere.
	let history = $state.raw<SelectedBuffs[]>([]);
	let cursor = $state(-1);
	const currentHistory = $derived(cursor >= 0 && JSON.stringify(selected) === JSON.stringify(history[cursor]));
	const canUndo = $derived(currentHistory && cursor > 0);
	const canRedo = $derived(currentHistory && cursor < history.length - 1);

	function changeOpen(next: boolean) {
		if (!next) {
			resetFilters();
			history = [];
			cursor = -1;
		}
		onOpenChange?.(next);
	}

	async function replaceBuffs(next: SelectedBuffs) {
		const trigger = document.activeElement;
		const controls = activeOnly ? Array.from(list.querySelectorAll<HTMLElement>(buffControl)) : [];
		const index = controls.findIndex((control) => control.matches(':focus, [data-state=open]'));
		const past = currentHistory ? history.slice(0, cursor + 1) : [selected];
		history = [...past.slice(-20), next];
		cursor = history.length - 1;
		onChange(next);
		await tick();
		if (!open) return;
		// Bulk actions disable themselves. Keep the next keyboard shortcut in the sheet.
		if (trigger?.matches(':disabled')) undoButton?.focus({ preventScroll: true });
		// Removing an active buff also removes its row in the Active view.
		if (index < 0 || controls[index].isConnected) return;
		const neighbor = controls[index + 1] ?? controls[index - 1];
		(neighbor ?? list.querySelector('button') ?? title)?.focus();
	}

	async function step(direction: -1 | 1) {
		if (direction === -1 ? !canUndo : !canRedo) return;
		const trigger = document.activeElement;
		cursor += direction;
		onChange(history[cursor]);
		await tick();
		if (open && (!trigger?.isConnected || trigger.matches(':disabled'))) {
			(direction === -1 ? redoButton : undoButton)?.focus({ preventScroll: true });
		}
	}

	function shortcuts(event: KeyboardEvent) {
		if (event.isComposing || event.defaultPrevented || event.altKey || event.target === searchInput) return;
		if (event.ctrlKey || event.metaKey) {
			const key = event.key.toLowerCase();
			if (key !== 'z' && !(event.ctrlKey && key === 'y')) return;
			event.preventDefault();
			void step(key === 'y' || event.shiftKey ? 1 : -1);
		} else if (event.key === '/') {
			event.preventDefault();
			void findBuff();
		}
	}
</script>

{#snippet effects(items: Buff['effects'], descriptionId?: string)}
	<span id={descriptionId} class="effects">
		{#each items as item (item.key)}
			<span>{statLabels[item.key]} <b>{item.value}</b></span>
		{/each}
	</span>
{/snippet}

{#snippet picker(
	label: string, value: string, onChange: (next: string) => void,
	group?: { key: string; options: Buff[]; active: boolean }
)}
	{const valueId = $derived((group?.key ?? id + '-tier') + '-value')}
	<Select.Root type="single" {value} onValueChange={onChange} loop scrollAlignment="center">
		<Select.Trigger
			id={group?.key}
			aria-label={group ? undefined : 'Filter by tier'}
			aria-describedby={group?.active ? valueId + ' ' + group.key + '-stats' : valueId}
			class={group ? 'buff-choice' : 'tier-filter'}
		>
			{#if !group}<LayersIcon />{/if}
			<span id={valueId} class="truncate">{value}</span>
			<ChevronDownIcon />
		</Select.Trigger>
		<Select.Portal>
			<Select.Content
				class="pocket-menu buff-menu"
				data-kind={group ? 'buff' : 'tier'}
				align={group ? 'start' : 'end'}
				sideOffset={5}
				collisionPadding={10}
			>
				<Select.ScrollUpButton class="buff-scroll"><ChevronUpIcon /></Select.ScrollUpButton>
				<Select.Viewport class="buff-options">
					<Select.Group aria-label={label}>
						{const empty = $derived(group ? 'None' : 'All tiers')}
						<Select.Item value={empty}>
							{#if !group}<LayersIcon />{/if}
							{empty}
							{#if !group}<span class="tier-amount">{activeCount} active</span>{/if}
							{#if value === empty}<CheckIcon />{/if}
						</Select.Item>
						{#if group}
							{#each group.options as option (option.name)}
								<Select.Item value={option.name}>
									<span class="flex flex-col gap-0.5">{option.name}{@render effects(option.effects)}</span>
									{#if value === option.name}<CheckIcon />{/if}
								</Select.Item>
							{/each}
						{:else}
							{#each counts as tier (tier.name)}
								{const Icon = $derived(icons[tier.name])}
								<Select.Item value={tier.name}>
									<Icon />{tier.name}
									<span class="tier-amount">{tier.count} active</span>
									{#if value === tier.name}<CheckIcon />{/if}
								</Select.Item>
							{/each}
						{/if}
					</Select.Group>
				</Select.Viewport>
				<Select.ScrollDownButton class="buff-scroll"><ChevronDownIcon /></Select.ScrollDownButton>
			</Select.Content>
		</Select.Portal>
	</Select.Root>
{/snippet}

<Sheet.Root bind:open onOpenChange={changeOpen}>
	<Sheet.Content
		side="right"
		class="data-[side=right]:w-[min(100vw,48rem)] data-[side=right]:sm:max-w-none"
		data-collaboration-target="buffs"
		onkeydown={shortcuts}
		onEscapeKeydown={(event) => {
			if (!query && !(narrow.current && searchOpen)) return;
			event.preventDefault();
			void closeSearch();
		}}
		onOpenAutoFocus={(event) => {
			event.preventDefault();
			(touch.current || narrow.current ? title : searchInput)?.focus({ preventScroll: true });
		}}
	>
		<PocketHeader title="Buffs" character="Pop Star" bind:ref={title} extra={marker}>
			<span class="buff-average" aria-live="polite">
				<span title="Average base damage with buffs"><span>Buffed</span> avg.</span>
				{#key average}<strong>{average}</strong>{/key}
				<b class={{ neutral: !activeCount }}>{gain}</b>
			</span>
		</PocketHeader>

		<div class="buff-tools">
			<RadioGroup.Root class="filters" aria-label="Show buffs" orientation="horizontal" bind:value={scope} onValueChange={resetPosition}>
				<RadioGroup.Item value="all">All buffs</RadioGroup.Item>
				<RadioGroup.Item value="active">Active <b>{activeCount}</b></RadioGroup.Item>
			</RadioGroup.Root>
			{@render picker('Tier', tierFilter, (next) => { tierFilter = next; resetPosition(); })}
			{#if narrow.current}
				<Button
					bind:ref={searchButton}
					variant="ghost"
					size="icon"
					aria-label={searchOpen || query ? 'Close search' : 'Search buffs'}
					aria-expanded={searchOpen || !!query}
					onclick={searchOpen || query ? closeSearch : findBuff}
				>
					{#if searchOpen || query}<XIcon />{:else}<SearchIcon />{/if}
				</Button>
			{/if}
			{#if !narrow.current || searchOpen || query}
				<InputGroup.Root class="buff-search">
					<InputGroup.Input
						bind:ref={searchInput}
						bind:value={query}
						aria-label="Search buffs by name or stat"
						placeholder="Search by name or stat"
						oninput={resetPosition}
						onkeydown={(event) => {
							if (event.isComposing || !['Enter', 'ArrowDown'].includes(event.key)) return;
							event.preventDefault();
							list.querySelector<HTMLElement>(buffControl)?.focus();
						}}
						enterkeyhint="search"
						autocomplete="off"
					/>
					<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
					{#if query}
						<InputGroup.Addon align="inline-end">
							<span class="search-count" role="status">{resultCount} {resultCount === 1 ? 'match' : 'matches'}</span>
							<InputGroup.Button
								size="icon-sm"
								aria-label="Clear search"
								onclick={() => { query = ''; resetPosition(); searchInput?.focus(); }}
							>
								<XIcon />
							</InputGroup.Button>
						</InputGroup.Addon>
					{/if}
				</InputGroup.Root>
			{/if}
		</div>

		<div bind:this={list} class="buff-list">
			{#each results as tier (tier.name)}
				<Field.Set class="min-w-0 gap-0" aria-labelledby="{id}-{tier.name}">
					<Field.Legend class="mb-0 w-full">
						<span class="tier-bar">
							<tier.icon />
							<span id="{id}-{tier.name}" class="tier-name">{tier.name}</span>
							<span class="tier-amount">{tier.count} active</span>
							{#if !terms.length && !activeOnly}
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
							{#each tier.singles as item (item.name)}
								{const key = $derived([id, tier.name, item.name].join('-').replaceAll(' ', '-'))}
								<Field.Field orientation="horizontal" class="buff-row">
									<Checkbox
										id={key}
										class="size-5 after:pointer-events-none"
										checked={tier.checked[item.name]}
										aria-labelledby="{key}-title"
										aria-describedby="{key}-stats"
										onCheckedChange={(value) => replaceBuffs(setSingleBuff(selected, tier.name, item.name, value))}
									/>
									<Field.Label for={key} class="min-w-0 cursor-pointer flex-col items-start gap-0.5">
										<span id="{key}-title" class="font-semibold">{item.name}</span>
										{@render effects(item.effects, key + '-stats')}
									</Field.Label>
								</Field.Field>
							{/each}
						</Field.Group>
					{/if}

					{#if tier.choices.length}
						<Field.Group class="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 sm:gap-x-5">
							{#each tier.choices as group (group.label)}
								{const key = $derived([id, tier.name, group.label].join('-').replaceAll(' ', '-'))}
								{const choose = (name: string) => replaceBuffs(setChoiceBuff(selected, tier.name, group.label, name))}
								<Field.Field class="min-w-0 gap-1.5">
									<Field.Label for={key}>{group.label}</Field.Label>
									{@render picker(group.label, group.value, choose, { key, options: group.alternatives, active: !!group.option })}
									{#if group.option}
										{@render effects(group.option.effects, key + '-stats')}
									{/if}
									{#if group.suggestions.length > 2}
										<span class="text-sm text-muted-foreground">{group.suggestions.length} matching options</span>
									{:else}
										{#each group.suggestions as match (match.name)}
											<Button
												size="sm"
												variant="secondary"
												class="h-auto min-h-8 whitespace-normal"
												onclick={() => { choose(match.name); document.getElementById(key)?.focus(); }}
											>Choose {match.name}</Button>
										{/each}
									{/if}
								</Field.Field>
							{/each}
						</Field.Group>
					{/if}
				</Field.Set>
			{:else}
				<Empty.Root>
					<Empty.Header>
						<Empty.Media variant="icon">
							{#if activeOnly && !activeCount}<FlaskConicalOffIcon />{:else}<SearchXIcon />{/if}
						</Empty.Media>
						<Empty.Title>{activeOnly && !activeCount ? 'No active buffs' : 'No matching buffs'}</Empty.Title>
						<Empty.Description>
							{activeOnly && !activeCount ? 'Show all buffs to pick one.' : 'Try a different name, stat or tier.'}
						</Empty.Description>
					</Empty.Header>
					<Button variant="outline" onclick={() => { resetFilters(); resetPosition(); title?.focus(); }}>Show all buffs</Button>
				</Empty.Root>
			{/each}
		</div>

		<Sheet.Footer class="buff-footer shrink-0 flex-row items-center border-t">
			<Button variant="ghost" disabled={!activeCount} onclick={() => replaceBuffs(cleared)}>
				<EraserIcon data-icon="inline-start" />
				Clear all<span class="sr-only"> {activeCount} active buffs</span>
			</Button>
			<Button bind:ref={undoButton} variant="outline" size="icon" aria-label="Undo" aria-keyshortcuts="Control+z Meta+z" title="Undo buff change" disabled={!canUndo} onclick={() => step(-1)}>
				<Undo2Icon />
			</Button>
			<Button bind:ref={redoButton} variant="outline" size="icon" aria-label="Redo" aria-keyshortcuts="Control+Shift+z Meta+Shift+z Control+y" title="Redo buff change" disabled={!canRedo} onclick={() => step(1)}>
				<Redo2Icon />
			</Button>
			<Sheet.Close>
				{#snippet child({ props })}
					<Button {...props} class="ml-auto sm:px-6">Done</Button>
				{/snippet}
			</Sheet.Close>
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>

<style>
	.buff-average { display: flex; flex-wrap: wrap; align-items: center; gap: .1rem .42rem; font-variant-numeric: tabular-nums; }
	.buff-average > span::first-letter { text-transform: uppercase; }
	.buff-average strong { color: var(--foreground); font-weight: 675; animation: update-average .16s ease-out; }
	@keyframes update-average { from { opacity: .7; translate: 0 2px; } }
	.buff-average b { color: var(--positive); font-weight: 615; }
	.buff-average b.neutral { color: var(--muted-foreground); }

	.buff-tools {
		margin-inline: var(--sheet-pad);
		padding-block: .8rem;
		border-block: 2px solid var(--foreground);
		border-bottom: 1px solid var(--border);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: .75rem;
	}
	.buff-tools :global(.filters button[aria-checked=true]) { color: var(--primary-foreground); background: var(--primary); }
	.buff-tools :global(.filters button[aria-checked=true] b) { color: inherit; background: color-mix(in srgb, currentColor 14%, transparent); }
	.buff-tools :global(.buff-search) { background: var(--muted); border-radius: .55rem; flex: 1; min-width: 12rem; }
	.buff-tools :global(.buff-search:not(:focus-within)) { border-color: var(--border); }
	.buff-tools :global(.buff-search:focus-within) { background: var(--card); }
	.buff-tools :global(.buff-search input) { font-size: .875rem; }
	.buff-tools .search-count { font-size: .75rem; white-space: nowrap; }

	.buff-list {
		min-height: 0;
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 var(--sheet-pad) 1.5rem;
		scroll-padding-block: .5rem;
	}
	.buff-list :global(fieldset + fieldset) { margin-top: 1.75rem; }
	.buff-list :global([data-slot=empty-icon]) { background: var(--highlight); }
	.buff-list :global([data-slot=empty-title]) { font: 680 1.25rem/1.3 var(--font-display); letter-spacing: -.03em; }
	.buff-list :global([data-slot=field-group]) { container-type: normal; }
	.tier-bar { display: flex; align-items: center; gap: .45rem; border-bottom: 1px solid var(--border); padding: .7rem 0; }
	.tier-name { font: 700 1.25rem/1.2 var(--font-display); letter-spacing: -.035em; }
	.tier-amount { margin-right: auto; font: 500 .8rem/1.25 var(--font-sans); font-variant-numeric: tabular-nums; color: var(--muted-foreground); white-space: nowrap; }
	.tier-bar :global(svg) { width: 1.1rem; height: 1.1rem; stroke-width: 1.85; color: var(--muted-foreground); }
	.buff-list :global(.buff-row) {
		position: relative;
		min-width: 0;
		border-bottom: 1px solid var(--border);
		align-items: flex-start;
		padding: .75rem .5rem;
		gap: .65rem;
		transition: background-color .14s, box-shadow .14s;
	}
	.buff-list :global(.buff-row label)::after { content: ''; position: absolute; inset: 0; }
	.buff-list :global(.buff-row [role=checkbox]) { z-index: 1; transition: background-color .15s, border-color .15s; }
	.buff-list :global(.buff-row [role=checkbox][aria-checked=false]) { background: var(--card); border-color: var(--input); }
	.buff-list :global(.buff-row [role=checkbox][aria-checked=true] svg) { animation: check-buff .18s ease-out; }
	@keyframes check-buff { from { transform: scale(.5); } }
	.buff-list :global(.buff-row:focus-within) { background: var(--highlight); box-shadow: inset 3px 0 var(--ring); }
	@media (hover:hover) {
		.buff-list :global(.buff-row:hover) { background: var(--highlight); box-shadow: inset 3px 0 var(--ring); }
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
	.effects b { white-space: nowrap; color: var(--foreground); font: 530 .8125rem/1.5 var(--font-mono); letter-spacing: -.035em; }
	:global(.buff-choice), :global(.tier-filter) {
		display: flex;
		align-items: center;
		gap: .4rem;
		border-radius: .55rem;
		min-height: 2.25rem;
		min-width: 0;
		font-size: .875rem;
		font-weight: 540;
		padding-inline: .7rem;
		transition: background-color .14s, border-color .14s;
	}
	:global(.tier-filter) { margin-left: auto; }
	:global(.tier-filter:hover), :global(.tier-filter[data-state=open]) { background: var(--muted); }
	:global(.buff-choice) { background: var(--card); border: 1px solid var(--input); justify-content: space-between; }
	:global(.buff-choice:is(:hover, [data-state=open])) { border-color: var(--quiet); }
	:global(:is(.buff-choice, .tier-filter) svg) { width: 1rem; height: 1rem; flex: none; color: var(--muted-foreground); }
	:global(:is(.buff-choice, .tier-filter) svg:last-child) { transition: transform .16s; }
	:global(:is(.buff-choice, .tier-filter)[data-state=open] svg:last-child) { transform: rotate(180deg); }
	:global(.buff-menu) { width: var(--bits-select-anchor-width); }
	:global(.buff-menu[data-kind=tier]) { width: 15rem; }
	:global(.buff-options) {
		max-height: min(48dvh, 24rem, var(--bits-select-content-available-height) - 3.5rem);
		overscroll-behavior: contain;
		mask-image: linear-gradient(transparent, black var(--start, 0%), black var(--end, 100%), transparent);
	}
	:global(.buff-scroll + .buff-options) { --start: .75rem; }
	:global(.buff-options:has(+ .buff-scroll)) { --end: calc(100% - .75rem); }
	:global(.buff-scroll) { display: grid; place-items: center; height: 1.25rem; cursor: pointer; }
	:global(.buff-menu [role=option] svg:last-child) { color: var(--foreground); margin-left: auto; }
	:global(.buff-menu[data-kind=tier] [role=option]:not([data-selected])) { padding-right: 2.2rem; }
	:global(.buff-menu) .tier-amount { margin-inline: auto 0; }
	:global(.buff-menu[data-kind=tier] [role=option] svg:last-child) { margin-left: 0; }
	:global(.buff-footer) { padding-inline: var(--sheet-pad); padding-top: .9rem; }

	@container sheet (width < 38rem) {
		.buff-tools { gap: .5rem; padding-block: .625rem; }
		.buff-tools :global(.filters) { gap: .12rem; }
		.buff-tools :global(.filters button) { padding-inline: .65rem; }
		.buff-tools :global(.buff-search) { flex-basis: 100%; }
		.buff-tools :global(.buff-search input) { font-size: 1rem; }
		:global(.tier-filter) { padding-inline: .45rem; }
		.tier-bar { gap: .36rem; }
		.tier-bar :global(button) { padding-inline: .6rem; }
		.tier-bar :global(svg) { width: 1rem; height: 1rem; }
	}
	@container sheet (width < 25rem) {
		:global(.tier-filter svg:first-child) { display: none; }
		.buff-tools { gap: .25rem; row-gap: .5rem; }
		.buff-tools :global(.filters button), :global(.tier-filter) { padding-inline: .5rem; font-size: .8125rem; }
	}
	@container sheet (width < 22rem) {
		.buff-average > span span { display: none; }
		.tier-bar :global(svg) { display: none; }
		.tier-bar { gap: .25rem; }
		.tier-name { font-size: 1.08rem; }
		.tier-amount { font-size: .72rem; }
		.buff-tools :global(.filters button), .tier-bar :global(button), :global(.tier-filter) { padding-inline: .35rem; }
		.buff-tools :global(.filters button), :global(.tier-filter) { gap: .25rem; }
		:global(.buff-footer) { gap: .35rem; }
	}
	@media (max-height: 30rem) {
		.buff-tools { padding-block: .4rem; }
		:global(.buff-footer) { padding-block: .4rem max(.4rem, env(safe-area-inset-bottom)); }
		.tier-bar { padding-block: .4rem; }
	}
</style>
