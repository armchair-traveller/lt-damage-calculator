<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { createSubscriber } from 'svelte/reactivity';
	import { online } from 'svelte/reactivity/window';
	import { getDb, getJazzContext, QuerySubscription } from 'jazz-tools/svelte';
	import { app } from '#lib/jazz.generated.js';
	import {
		aggregateCollaborationParticipants,
		parseCollaborationTarget,
		sameCollaborationActivity,
		startCollaborationPresence,
		type CollaborationParticipant,
		type CollaborationPresenceMode,
		type CollaborationRole,
		type CollaborationTarget
	} from '#lib/live-builds/collaboration.js';

	let {
		buildId,
		generation,
		slug,
		mode,
		role,
		target,
		onParticipants
	}: {
		buildId: string;
		generation: number;
		slug: string;
		mode: 'live-edit' | 'live-view';
		role: CollaborationRole;
		target: CollaborationTarget | null;
		onParticipants: (participants: CollaborationParticipant[]) => void;
	} = $props();

	const db = getDb();
	const jazz = getJazzContext();
	// The parent snippet receives a new build row on every save. Subscribe
	// and join again only when the room itself changes.
	const roomId = $derived(buildId);
	const roomGeneration = $derived(generation);
	const userId = $derived(jazz.session?.identity.subject);
	let pageVisible = $state(
		typeof document === 'undefined' || document.visibilityState === 'visible'
	);
	const subscribeSync = createSubscriber((notify) => db.onSyncStatusChange(notify));
	const active = $derived.by(() => {
		if (!pageVisible || !online.current) return false;
		subscribeSync();
		return db.getSyncStatus().link.state === 'connected';
	});

	// Expire rows locally. A moving timestamp filter would reopen the subscription every tick.
	const presenceRows = new QuerySubscription(() => {
		if (!active) return;
		return app.liveBuildPresence
			.where({ build_id: roomId, generation: roomGeneration, visible: true })
			.select('*', '$updatedAt')
			.orderBy('$updatedAt', 'desc')
			.limit(128);
	});

	function activity() {
		const presenceMode: CollaborationPresenceMode =
			mode === 'live-edit' && role !== 'viewer' ? 'edit' : 'view';
		return {
			mode: presenceMode,
			target: presenceMode === 'edit' ? parseCollaborationTarget(target) : null
		};
	}

	function randomSessionId() {
		if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
		const bytes = crypto.getRandomValues(new Uint8Array(16));
		bytes[6] = (bytes[6]! & 0x0f) | 0x40;
		bytes[8] = (bytes[8]! & 0x3f) | 0x80;
		return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
	}

	function sessionIdForSlug(currentSlug: string) {
		const storageKey = `ltdc:presence-session:v1:${currentSlug}`;
		try {
			const existing = sessionStorage.getItem(storageKey);
			if (existing) return existing;
			const created = randomSessionId();
			sessionStorage.setItem(storageKey, created);
			return created;
		} catch {
			return randomSessionId();
		}
	}

	function markPageVisibility() {
		pageVisible = document.visibilityState === 'visible';
	}

	$effect(() => {
		if (!active || !userId || !slug) return;

		const identity = {
			build_id: roomId,
			generation: roomGeneration,
			user_id: userId,
			session_id: sessionIdForSlug(slug),
			visible: true
		};
		const session = startCollaborationPresence(untrack(activity), {
			insert(values) {
				const result = db.insert(app.liveBuildPresence, { ...identity, ...values });
				return { id: result.value.id, confirmed: result.wait({ tier: 'global' }) };
			},
			async update(id, values) {
				await db.update(app.liveBuildPresence, id, values).wait({ tier: 'global' });
			},
			async remove(id) {
				await db.delete(app.liveBuildPresence, id).wait({ tier: 'global' });
			}
		});

		// Changing fields updates the current row without leaving the room.
		$effect(() => session.change(activity()));
		return session.stop;
	});

	let displayed: CollaborationParticipant[] = [];
	let displayedMode: typeof mode | undefined;
	$effect(() => {
		const rows = active ? presenceRows.current ?? [] : [];
		const options = { slug, selfUserId: userId ?? null, selfRole: role };
		const currentMode = mode;
		let timer: number | undefined;
		function refreshRoster(coalesce = false) {
			const { participants, expiresAt } = aggregateCollaborationParticipants(rows, options);
			// On reconnect Jazz can replay a leave and a join a few milliseconds
			// apart. Let the count settle without delaying changes of field.
			if (coalesce && displayed.length !== participants.length) {
				timer = window.setTimeout(refreshRoster, 50);
				return;
			}
			if (displayedMode !== currentMode || !sameCollaborationActivity(displayed, participants)) {
				displayedMode = currentMode;
				displayed = participants;
				onParticipants(participants);
			}
			if (Number.isFinite(expiresAt)) {
				timer = window.setTimeout(refreshRoster, Math.max(0, expiresAt - Date.now()));
			}
		}
		refreshRoster(active);
		return () => window.clearTimeout(timer);
	});

	onDestroy(() => onParticipants([]));
</script>

<svelte:document onvisibilitychange={markPageVisibility} />
<svelte:window onpagehide={() => (pageVisible = false)} onpageshow={markPageVisibility} />
