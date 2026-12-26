<script lang="ts">
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SunIcon from '@lucide/svelte/icons/sun';
	import { mode, toggleMode } from 'mode-watcher';
	import { Button } from '$lib/components/ui/button/index.js';

	const label = $derived(mode.current === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
</script>

<Button variant="ghost" size="icon" aria-label={label} title={label} onclick={toggleMode}>
	{#if mode.current === 'dark'}
		<SunIcon />
	{:else}
		<MoonIcon />
	{/if}
</Button>
