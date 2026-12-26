<script lang="ts">
	import { Select } from 'bits-ui';
	import CheckIcon from '@lucide/svelte/icons/check';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import FlaskConicalOffIcon from '@lucide/svelte/icons/flask-conical-off';

	let { buffed = $bindable() }: { buffed: boolean } = $props();
	const items = [
		{ value: 'on', label: 'With buffs', icon: FlaskConicalIcon },
		{ value: 'off', label: 'No buffs', icon: FlaskConicalOffIcon }
	];
</script>

<Select.Root type="single" {items} value={buffed ? 'on' : 'off'} onValueChange={(value) => buffed = value === 'on'}>
	<Select.Trigger class="buff-mode" aria-label={`Calculate damage: ${buffed ? 'With buffs' : 'No buffs'}`}>
		{buffed ? 'With buffs' : 'No buffs'} <ChevronDownIcon />
	</Select.Trigger>
	<Select.Portal>
		<Select.Content align="end" sideOffset={5} collisionPadding={10} class="pocket-menu w-44">
			<Select.Viewport>
				{#each items as item (item.value)}
					<Select.Item value={item.value} label={item.label}>
						<item.icon /> {item.label}
						{#if buffed === (item.value === 'on')}<CheckIcon class="ml-auto" />{/if}
					</Select.Item>
				{/each}
			</Select.Viewport>
		</Select.Content>
	</Select.Portal>
</Select.Root>
