<script lang="ts">
	import GaugeIcon from '@lucide/svelte/icons/gauge';
	import type { calculateDashboard } from '$lib/calculator/model.js';
	import * as Table from '$lib/components/ui/table/index.js';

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

<section class="game-panel combat-power-panel min-w-0 border" aria-labelledby="combat-power-title">
	<div class="game-panel-header flex items-center gap-2 border-b px-4 py-2.5">
		<GaugeIcon class="size-4 text-primary" />
		<h2 id="combat-power-title">Combat power</h2>
	</div>
	<div class="flex flex-col gap-3 p-4">
		<Table.Root>
			<Table.Caption class="sr-only">Estimated average combat power (CBP), before and after buffs</Table.Caption>
			<Table.Header>
				<Table.Row>
					<Table.Head scope="col" class="h-9 px-1">Build</Table.Head>
					<Table.Head scope="col" class="h-9 px-1 text-right">Regular</Table.Head>
					<Table.Head scope="col" class="h-9 px-1 text-right">Buffed</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each builds as build (build.id)}
					<Table.Row>
						<Table.Head scope="row" class="h-10 px-1">{build.label}</Table.Head>
						<Table.Cell class="px-1 py-2 text-right tabular-nums">{formatPower(build.regular.total)}</Table.Cell>
						<Table.Cell class="px-1 py-2 text-right tabular-nums">{formatPower(build.buffed.total)}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
		<details class="border-t pt-3">
			<summary class="cursor-pointer rounded-sm text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring">
				Direct &amp; summon breakdown
			</summary>
			<div class="mt-3 flex flex-col gap-3">
				<p class="text-sm text-muted-foreground">
					CBP estimates use fixed skill factors and equal direct/summon and normal/boss weights.
					Target defenses and combat parameters do not affect them.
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
</section>
