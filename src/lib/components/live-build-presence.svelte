<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { getDb, getJazzContext, QuerySubscription } from 'jazz-tools/svelte';
	import { app } from '#lib/jazz.generated.js';
	import {
		COLLABORATION_HEARTBEAT_MS,
		COLLABORATION_STALE_AFTER_MS,
		aggregateCollaborationParticipants,
		parseCollaborationTarget,
		type CollaborationParticipant,
		type CollaborationPresenceMode,
		type CollaborationRole,
		type CollaborationTarget
	} from '#lib/live-builds/collaboration.js';

	type OwnPresence = {
		id: string;
		mode: CollaborationPresenceMode;
		target: CollaborationTarget | null;
	};
	type PresenceUpdate = {
		mode?: CollaborationPresenceMode;
		target?: CollaborationTarget | null;
		visible?: boolean;
		lastSeenAt?: Date;
	};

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
	let pageVisible = $state(
		typeof document === 'undefined' || document.visibilityState === 'visible'
	);
	let ownPresence = $state.raw<OwnPresence | null>(null);
	let staleClock = $state(Date.now());

	const presenceRows = new QuerySubscription(() =>
		app.liveBuildPresence
			.where({
				build_id: buildId,
				generation,
				visible: true,
				$updatedAt: {
					gte: new Date(staleClock - COLLABORATION_STALE_AFTER_MS),
					lte: new Date(staleClock + COLLABORATION_STALE_AFTER_MS)
				}
			})
			.select('*', '$updatedAt')
			.orderBy('$updatedAt', 'desc')
			.limit(128)
	);

	function rowMode(): CollaborationPresenceMode {
		return mode === 'live-edit' && role !== 'viewer' ? 'edit' : 'view';
	}

	function publishedTarget(presenceMode = rowMode()) {
		return presenceMode === 'edit' ? parseCollaborationTarget(target) : null;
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

	async function updatePresence(id: string, values: PresenceUpdate) {
		try {
			await db.update(app.liveBuildPresence, id, values).wait({ tier: 'global' });
		} catch {
			// Presence is intentionally best effort and must never interrupt the workbench.
		}
	}

	async function deletePresence(id: string) {
		try {
			await db.delete(app.liveBuildPresence, id).wait({ tier: 'global' });
		} catch {
			// Stopping sharing or rotating the edit link already deletes the server row.
		}
	}

	function markPageVisibility() {
		pageVisible = document.visibilityState === 'visible';
		if (!pageVisible && ownPresence) {
			void updatePresence(ownPresence.id, { visible: false, lastSeenAt: new Date() });
		}
	}

	function markPageHidden() {
		pageVisible = false;
		if (ownPresence) {
			void updatePresence(ownPresence.id, { visible: false, lastSeenAt: new Date() });
		}
	}

	function markPageShown() {
		pageVisible = document.visibilityState === 'visible';
	}

	$effect(() => {
		const userId = jazz.session?.identity.subject;
		const currentSlug = slug;
		if (!pageVisible || !userId || !currentSlug) {
			ownPresence = null;
			return;
		}

		const initialMode = untrack(rowMode);
		const initialTarget = untrack(() => publishedTarget(initialMode));
		let inserted: OwnPresence | null = null;
		try {
			const result = db.insert(app.liveBuildPresence, {
				build_id: buildId,
				generation,
				user_id: userId,
				session_id: sessionIdForSlug(currentSlug),
				mode: initialMode,
				target: initialTarget,
				visible: true,
				lastSeenAt: new Date()
			});
			inserted = { id: result.value.id, mode: initialMode, target: initialTarget };
			ownPresence = inserted;
			void result.wait({ tier: 'global' }).catch(() => {
				if (ownPresence === inserted) ownPresence = null;
			});
		} catch {
			ownPresence = null;
		}

		return () => {
			if (!inserted) return;
			if (ownPresence?.id === inserted.id) ownPresence = null;
			void deletePresence(inserted.id);
		};
	});

	$effect(() => {
		const presence = ownPresence;
		const nextMode = rowMode();
		const nextTarget = publishedTarget(nextMode);
		if (!presence || (presence.mode === nextMode && presence.target === nextTarget)) return;

		void updatePresence(presence.id, {
			mode: nextMode,
			target: nextTarget,
			visible: true,
			lastSeenAt: new Date()
		});
		presence.mode = nextMode;
		presence.target = nextTarget;
	});

	$effect(() => {
		const presence = ownPresence;
		if (!presence || !pageVisible) return;

		const heartbeat = window.setInterval(() => {
			const currentMode = rowMode();
			void updatePresence(presence.id, {
				mode: currentMode,
				target: publishedTarget(currentMode),
				visible: true,
				lastSeenAt: new Date()
			});
		}, COLLABORATION_HEARTBEAT_MS);
		return () => window.clearInterval(heartbeat);
	});

	$effect(() => {
		const interval = window.setInterval(() => {
			staleClock = Date.now();
		}, Math.min(5_000, COLLABORATION_STALE_AFTER_MS));
		return () => window.clearInterval(interval);
	});

	const participants = $derived.by(() =>
		aggregateCollaborationParticipants(
			presenceRows.current ?? [],
			{
				slug,
				selfUserId: jazz.session?.identity.subject ?? null,
				selfRole: role,
				now: staleClock
			}
		)
	);

	$effect(() => {
		onParticipants(participants);
	});

	onDestroy(() => onParticipants([]));
</script>

<svelte:document onvisibilitychange={markPageVisibility} />
<svelte:window onpagehide={markPageHidden} onpageshow={markPageShown} />
