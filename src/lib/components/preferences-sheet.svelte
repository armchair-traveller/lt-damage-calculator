<script lang="ts">
	import { userPrefersMode, setMode } from 'mode-watcher';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SunIcon from '@lucide/svelte/icons/sun';
	import MonitorIcon from '@lucide/svelte/icons/monitor';
	import CheckIcon from '@lucide/svelte/icons/check';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import KeyboardIcon from '@lucide/svelte/icons/keyboard';
	import ArchiveIcon from '@lucide/svelte/icons/archive';
	import GaugeIcon from '@lucide/svelte/icons/gauge';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import ImagePlusIcon from '@lucide/svelte/icons/image-plus';
	import ScaleIcon from '@lucide/svelte/icons/scale';
	import type { Snippet } from 'svelte';
	import * as Sheet from './ui/sheet/index.js';
	import PocketHeader from './pocket-header.svelte';

	let {
		open = $bindable(), compact, status, onDensity, backup, tips, audit, results, importStats, values
	}: {
		open: boolean;
		compact: boolean;
		status: string;
		onDensity: (compact: boolean) => void;
		backup?: () => void;
		tips: () => void;
		audit: () => void;
		results: () => void;
		importStats?: () => void;
		values?: () => void;
	} = $props();

	const themes = [
		{ label: 'Light', value: 'light', icon: SunIcon },
		{ label: 'Dark', value: 'dark', icon: MoonIcon },
		{ label: 'System', value: 'system', icon: MonitorIcon }
	] as const;
</script>

{#snippet link(label: string, show: (() => void) | undefined, icon: Snippet)}
	{#if show}
		<button onclick={() => { open = false; show(); }}>
			{@render icon()} {label} <ChevronRightIcon />
		</button>
	{/if}
{/snippet}

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
		<PocketHeader title="Preferences" character="Windia">{status}</PocketHeader>
		<div class="settings">
			<fieldset>
				<legend>Appearance</legend>
				<div class="choices">
					{#each themes as theme (theme.value)}
						<label>
							<input type="radio" name="theme" class="sr-only" value={theme.value}
								checked={userPrefersMode.current === theme.value} onchange={() => setMode(theme.value)} />
							<theme.icon /> {theme.label}
						</label>
					{/each}
				</div>
			</fieldset>
			<fieldset>
				<legend>Row height</legend>
				<div class="choices">
					{#each ['Regular', 'Compact'] as size, index (size)}
						<label class="density">
							<input class="sr-only" type="radio" name="density" value={size}
								checked={compact === Boolean(index)} onchange={() => onDensity(Boolean(index))} />
							<span class={['sample', { dense: index === 1 }]} aria-hidden="true">
								<i></i><i></i><i></i>
							</span>
							{size}
							{#if compact === Boolean(index)}<CheckIcon />{/if}
						</label>
					{/each}
				</div>
			</fieldset>
			<div class="links">
				{@render link('Damage breakdown', results, gauge)}
				{@render link('Stats and defenses', audit, list)}
				{@render link('Stat values', values, scale)}
				{@render link('Import screenshot', importStats, upload)}
				{@render link('Backup and recovery', backup, archive)}
				{@render link('Input tips', tips, keyboard)}
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>

{#snippet gauge()}<GaugeIcon />{/snippet}
{#snippet list()}<ListChecksIcon />{/snippet}
{#snippet scale()}<ScaleIcon />{/snippet}
{#snippet upload()}<ImagePlusIcon />{/snippet}
{#snippet archive()}<ArchiveIcon />{/snippet}
{#snippet keyboard()}<KeyboardIcon />{/snippet}

<style>
	.settings { margin-inline: var(--sheet-pad); border-top: 2px solid var(--foreground); padding-bottom: 1.5rem; }
	fieldset { min-width: 0; margin-block: 1.45rem; }
	legend { font: 700 1.32rem/1.2 var(--font-display); letter-spacing: -.03em; margin-bottom: .8rem; }
	.choices { display: flex; align-items: stretch; gap: .5rem; }
	label, button { display: flex; align-items: center; gap: .5rem; font-weight: 555; cursor: pointer; border-radius: .65rem; transition: color .16s, background .16s, border-color .16s; }
	label { justify-content: center; min-height: 2.65rem; flex: 1; background: var(--card); border: 1px solid var(--border); }
	label:hover, button:hover { background: var(--muted); }
	label:has(input:checked) { color: var(--primary-foreground); background: var(--primary); border-color: var(--primary); }
	label:has(input:focus-visible) { outline: 2px solid var(--ring); outline-offset: 2px; }
	.density { position: relative; flex-direction: column; gap: .6rem; padding: 1rem 0 .68rem; }
	.density:has(input:checked) { color: var(--foreground); background: var(--highlight); border-color: var(--ring); }
	.density :global(svg) { position: absolute; width: .9rem; right: .47rem; top: .36rem; }
	.sample { display: flex; justify-content: center; flex-direction: column; height: 1.85rem; width: 57%; gap: .32rem; }
	.sample.dense { gap: .12rem; }
	i { height: .36rem; background: linear-gradient(to right,var(--quiet) 0 47%,transparent 47% 53%,var(--comparison-a-foreground) 53% 74%,transparent 74% 79%,var(--comparison-b-foreground) 79% 100%); opacity: .55; border-radius: .085rem; }
	.density:has(input:checked) i { opacity: .85; }
	.links { border-top: 1px solid var(--border); padding-top: .8rem; }
	button { width: 100%; min-height: 3.1rem; text-align: left; padding: .55rem; gap: .85rem; }
	.settings :global(svg) { flex: none; width: 1.1rem; height: 1.1rem; }
	button :global(svg) { color: var(--muted-foreground); }
	button :global(svg:last-child) { margin-left: auto; transition: transform .17s; }
	button:hover :global(svg:last-child) { transform: translateX(2px); }
	@container sheet (width < 22rem) { label { gap: .3rem; font-size: .8125rem; } }
</style>
