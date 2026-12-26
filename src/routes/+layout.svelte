<script lang="ts">
	import { dev } from '$app/env';
	import { PUBLIC_JAZZ_APP_ID } from '$app/env/public';
	import { onDestroy, type Snippet } from 'svelte';
	import { ModeWatcher } from 'mode-watcher';
	import {
		openLiveBuildSession,
		setJazzAuthContext,
		type LiveBuildSession
	} from '#lib/jazz-auth-context.js';
	import './layout.css';

	let { children }: { children: Snippet } = $props();

	const configured = dev || Boolean(PUBLIC_JAZZ_APP_ID);
	let session = $state.raw<LiveBuildSession | null>(null);
	let opening: Promise<LiveBuildSession> | undefined;

	async function getSession() {
		if (!configured) throw new Error('Live sharing is not configured for this deployment.');
		if (session) return session;
		opening ??= openLiveBuildSession(window.localStorage, dev ? undefined : PUBLIC_JAZZ_APP_ID);
		try {
			session = await opening;
			return session;
		} finally {
			opening = undefined;
		}
	}

	setJazzAuthContext({
		configured,
		get session() {
			return session;
		},
		getSession
	});

	onDestroy(() => {
		if (session) void session.close();
		else void opening?.then((started) => started.close(), () => {});
	});
</script>

<ModeWatcher disableHeadScriptInjection />
{@render children()}
