<script lang="ts">
	import ChangeGem from './change-gem.svelte';

	let { dragging }: { dragging: boolean } = $props();
</script>

<!-- Schematic only. The two panels should fit in a single crop. -->
<span class={['crop', { dragging }]} aria-hidden="true">
	<span class="frame"></span>
	<span class="panel">
		<strong>Detailed Stats</strong>
		<span class="row">STR <b>5,549,394</b></span>
		<span class="row">INT <b>1,082,155</b></span>
		<span class="row">Attack <b>58,140</b></span>
	</span>
	<span class="panel">
		<strong>Additional Details</strong>
		<span class="row">Strength <b>438%</b></span>
		<span class="row">Intelligence <b>120%</b></span>
		<span class="row">
			<ChangeGem side="a" /> <span></span>
			<ChangeGem side="b" /> <span></span>
		</span>
	</span>
</span>

<style>
	.crop {
		--gem-size: 1.22em;
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: .65em;
		width: min(100%, 24em);
		padding: 1.2em;
		font-size: clamp(.65rem, 3.4cqw, .84rem);
		transition: transform .25s ease-out;
	}
	.frame {
		position: absolute;
		inset: 0;
		color: color-mix(in srgb, var(--ring), var(--foreground) 20%);
		border: 2px solid currentColor;
		border-radius: .7em;
		mask-image: linear-gradient(to right, black 1.2em, transparent 1.2em calc(100% - 1.2em), black 0),
			linear-gradient(to bottom, black 1.2em, transparent 1.2em calc(100% - 1.2em), black 0);
		mask-composite: intersect;
	}
	.panel {
		display: grid;
		grid-template-rows: 2.15em repeat(3, 1.72em);
		padding-bottom: .38em;
		border-radius: .55em;
		background: var(--card);
		box-shadow: 0 0 0 .1em color-mix(in srgb, var(--foreground) 30%, var(--border)),
			0 .26em 0 color-mix(in srgb, var(--pocket) 36%, transparent);
		transform: translateY(-.14em) rotate(-3deg);
		transition: transform .3s cubic-bezier(.18, .69, .22, 1.25);
	}
	.panel:last-child { transform: translateY(.15em) rotate(3deg); }
	strong {
		background: var(--primary);
		color: var(--primary-foreground);
		border-radius: .52em .52em 0 0;
		text-align: center;
		font: 690 1.01em/1.98 var(--font-display);
		letter-spacing: -.025em;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 .74em;
		gap: .37em;
		color: var(--muted-foreground);
		font-size: .82em;
		font-weight: 590;
		letter-spacing: -.035em;
		border-bottom: 1px solid var(--border);
	}
	.row:last-child { border: 0; }
	.row b { font: 660 1em var(--font-mono); color: var(--foreground); }
	.row span { height: .4em; border-radius: 1rem; flex: 1; background: var(--input); }
	.dragging .panel, :global(.drop-zone:has(:focus-visible)) .panel { transform: none; }
	.dragging { transform: scale(1.04); }
	@media (hover:hover) {
		:global(.drop-zone:hover) .panel { transform: none; }
	}
</style>
