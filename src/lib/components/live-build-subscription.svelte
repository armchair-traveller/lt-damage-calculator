<script lang="ts">
	import { QuerySubscriptionOne } from 'jazz-tools/svelte';
	import { untrack, type Snippet } from 'svelte';
	import type { LiveBuildMetadata } from '#lib/live-builds/contracts.js';
	import { app } from '#lib/jazz.generated.js';

	let {
		slug,
		children,
		onRevision,
		onUnavailable,
		onError
	}: {
		slug: string;
		children: Snippet<[buildId: string, generation: number]>;
		onRevision: (metadata: LiveBuildMetadata) => void;
		onUnavailable?: () => void;
		onError?: (error: Error) => void;
	} = $props();

	// Only the API needs the compressed snapshot. Presence shares this metadata subscription.
	const builds = new QuerySubscriptionOne(() =>
		app.liveBuilds
			.where({ publicSlug: slug })
			.select('publicSlug', 'editGeneration', 'revision', 'expiresAt', 'pinned')
	);
	let last: LiveBuildMetadata | undefined;
	let observedSlug = '';
	let reportedUnavailable = false;
	let lastError: Error | null = null;
	let expiryTimer: number | null = null;

	function clearExpiryTimer() {
		if (expiryTimer !== null) window.clearTimeout(expiryTimer);
		expiryTimer = null;
	}

	function reportUnavailable() {
		if (reportedUnavailable) return;
		reportedUnavailable = true;
		untrack(() => onUnavailable?.());
	}

	function scheduleExpiry(expiryTime: number, expectedSlug: string) {
		clearExpiryTimer();
		const checkExpiry = () => {
			if (observedSlug !== expectedSlug || reportedUnavailable) return;
			const remaining = expiryTime - Date.now();
			if (remaining <= 0) {
				reportUnavailable();
				return;
			}
			expiryTimer = window.setTimeout(checkExpiry, Math.min(remaining, 2_147_483_647));
		};
		checkExpiry();
	}

	$effect(() => {
		clearExpiryTimer();
		if (slug !== observedSlug) {
			observedSlug = slug;
			last = undefined;
			reportedUnavailable = false;
			lastError = null;
		}
		const build = builds.current;
		const expiryTime = build?.expiresAt && !build.pinned ? build.expiresAt.getTime() : null;
		if (expiryTime !== null && Number.isFinite(expiryTime) && expiryTime <= Date.now()) {
			reportUnavailable();
		} else if (build) {
			reportedUnavailable = false;
			if (expiryTime !== null && Number.isFinite(expiryTime)) scheduleExpiry(expiryTime, slug);
			const { revision, editGeneration, pinned } = build;
			if (revision !== last?.revision || editGeneration !== last.editGeneration || pinned !== last.pinned) {
				const metadata = { revision, editGeneration, pinned };
				last = metadata;
				untrack(() => onRevision(metadata));
			}
		}
		if (build === null && !builds.isLoading && !builds.error) {
			reportUnavailable();
		}
		if (builds.error && builds.error !== lastError) {
			const error = builds.error;
			lastError = error;
			untrack(() => onError?.(error));
		}
		return clearExpiryTimer;
	});
</script>

{#if builds.current?.publicSlug === slug}
	{@render children(builds.current.id, builds.current.editGeneration)}
{/if}
