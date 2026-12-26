<script lang="ts">
	import { QuerySubscriptionOne } from 'jazz-tools/svelte';
	import type { Snippet } from 'svelte';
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
		onRevision: (revision: number, editGenerationChanged?: boolean) => void;
		onUnavailable?: () => void;
		onError?: (error: Error) => void;
	} = $props();

	// Only the API needs the compressed snapshot. Presence shares this metadata subscription.
	const builds = new QuerySubscriptionOne(() =>
		app.liveBuilds
			.where({ publicSlug: slug })
			.select('publicSlug', 'editGeneration', 'revision', 'expiresAt', 'pinned')
	);
	let lastRevision = -1;
	let lastEditGeneration = -1;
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
		onUnavailable?.();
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
			lastRevision = -1;
			lastEditGeneration = -1;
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
			if (build.revision !== lastRevision || build.editGeneration !== lastEditGeneration) {
				const editGenerationChanged =
					lastEditGeneration === -1 || build.editGeneration !== lastEditGeneration;
				lastRevision = build.revision;
				lastEditGeneration = build.editGeneration;
				onRevision(build.revision, editGenerationChanged);
			}
		}
		if (build === null && !builds.isLoading) {
			reportUnavailable();
		}
		if (builds.error && builds.error !== lastError) {
			lastError = builds.error;
			onError?.(builds.error);
		}
		return clearExpiryTimer;
	});
</script>

{#if builds.current?.publicSlug === slug}
	{@render children(builds.current.id, builds.current.editGeneration)}
{/if}
