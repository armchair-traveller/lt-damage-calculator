<script lang="ts">
	import ruby from '$lib/assets/ruby.png';
	import sapphire from '$lib/assets/sapphire.png';
	import type { ComparisonSide } from '$lib/calculator/comparison-view.js';

	let { side }: { side: ComparisonSide } = $props();
</script>

<img src={side === 'a' ? ruby : sapphire} alt="" width="22" height="22" />

<style>
	img {
		width: var(--gem-size, 1.375rem);
		height: var(--gem-size, 1.375rem);
		flex-shrink: 0;
		image-rendering: pixelated;
	}
</style>
