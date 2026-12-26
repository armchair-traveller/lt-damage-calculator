<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import type { calculateDashboard } from '#lib/calculator/model.js';
	import * as Table from '#lib/components/ui/table/index.js';

	let { values }: { values: ReturnType<typeof calculateDashboard>['combatPower'] } = $props();
	const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
	const formatPower = (value: number) => Number.isFinite(value) ? formatter.format(value) : '—';
	const builds = $derived([
		{ id: 'base', label: 'Base', regular: values.base, buffed: values.buffed },
		{ id: 'a', label: 'A', regular: values.a, buffed: values.buffedA },
		{ id: 'b', label: 'B', regular: values.b, buffed: values.buffedB }
	]);
	const routes = [{ id: 'direct', label: 'Direct' }, { id: 'summon', label: 'Summon' }] as const;
</script>

<div class="combat-power-panel">
	<table class="data-grid">
		<caption class="sr-only">Estimated combat power before and after buffs</caption>
		<thead>
			<tr>
				<th scope="col">Build</th>
				<th scope="col">Regular</th>
				<th scope="col">Buffed</th>
			</tr>
		</thead>
		<tbody>
			{#each builds as build (build.id)}
				<tr>
					<th scope="row" data-build={build.id}>{build.id === 'base' ? 'Base' : `Change ${build.label}`}</th>
					<td>{formatPower(build.regular.total)}</td>
					<td>{formatPower(build.buffed.total)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<details>
		<summary>Direct and summon breakdown <ChevronDownIcon /></summary>
		<div class="mt-3 flex flex-col gap-3">
			<p class="text-sm text-muted-foreground">
				Combat power uses fixed skill factors and weights each attack type and enemy equally. Your target and combat settings only affect damage.
			</p>
			{#each builds as build (build.id)}
				<Table.Root>
					<Table.Caption class="sr-only">{build.label === 'Base' ? 'Base' : `Change ${build.label}`} combat power breakdown</Table.Caption>
					<Table.Header>
						<Table.Row>
							<Table.Head scope="col" class="h-9 px-1">{build.label === 'Base' ? 'Base' : `Change ${build.label}`}</Table.Head>
							<Table.Head scope="col" class="h-9 px-1 text-right">Regular</Table.Head>
							<Table.Head scope="col" class="h-9 px-1 text-right">Buffed</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each routes as route (route.id)}
							<Table.Row>
								<Table.Head scope="row" class="h-10 px-1">{route.label}</Table.Head>
								<Table.Cell class="px-1 py-2 text-right tabular-nums">{formatPower(build.regular[route.id])}</Table.Cell>
								<Table.Cell class="px-1 py-2 text-right tabular-nums">{formatPower(build.buffed[route.id])}</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			{/each}
		</div>
	</details>
</div>
