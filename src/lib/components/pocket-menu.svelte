<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import type { Snippet } from 'svelte';

	let { children, align = 'end', class: className = 'w-60' }: {
		children: Snippet;
		align?: 'start' | 'center' | 'end';
		class?: string;
	} = $props();
</script>

<DropdownMenu.Portal>
	<DropdownMenu.Content class={`pocket-menu ${className}`} {align} sideOffset={7} collisionPadding={10} loop>
		{@render children()}
	</DropdownMenu.Content>
</DropdownMenu.Portal>
