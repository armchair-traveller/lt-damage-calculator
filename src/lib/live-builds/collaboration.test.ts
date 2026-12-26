import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	COLLABORATION_HEARTBEAT_MS,
	COLLABORATION_STALE_AFTER_MS,
	aggregateCollaborationParticipants,
	collaborationAlias,
	collaborationColor,
	collaborationTargetLabel,
	collaborationTargetPanel,
	collaborationTargetSurface,
	parameterCollaborationTarget,
	parseCollaborationTarget,
	sameCollaborationActivity,
	startCollaborationPresence,
	statCollaborationTarget,
	type CollaborationPresenceRecord
} from './collaboration.js';

function presence(
	overrides: Partial<CollaborationPresenceRecord> = {}
): CollaborationPresenceRecord {
	return {
		id: 'row-1',
		user_id: 'user-1',
		session_id: 'session-1',
		mode: 'edit',
		target: 'stat:base:attack:flat',
		visible: true,
		lastSeenAt: new Date(100_000),
		...overrides
	};
}

describe('collaboration targets', () => {
	it('constructs and parses canonical stat and parameter targets', () => {
		expect(statCollaborationTarget('a', 'critical', 1)).toBe('stat:a:critical:percent');
		expect(parameterCollaborationTarget('boss-weight')).toBe('parameter:boss-weight');
		expect(parseCollaborationTarget('stat:b:attack:flat')).toBe('stat:b:attack:flat');
		expect(parseCollaborationTarget('parameter:class-preset')).toBe('parameter:class-preset');
		expect(parseCollaborationTarget('buffs')).toBe('buffs');
	});

	it('rejects malformed targets and percent fields that do not exist', () => {
		expect(parseCollaborationTarget('stat:c:attack:flat')).toBeNull();
		expect(parseCollaborationTarget('stat:base:not-a-stat:flat')).toBeNull();
		expect(parseCollaborationTarget('stat:base:ratio:percent')).toBeNull();
		expect(parseCollaborationTarget('parameter:not-a-parameter')).toBeNull();
		expect(parseCollaborationTarget(`stat:base:attack:${'x'.repeat(100)}`)).toBeNull();
		expect(parseCollaborationTarget({ target: 'workbench' })).toBeNull();
	});

	it('provides activity labels and navigation groupings', () => {
		const statTarget = statCollaborationTarget('b', 'bossAdded', 'percent');
		expect(collaborationTargetLabel(statTarget)).toBe('Change B · Boss Added · Percent');
		expect(collaborationTargetSurface(statTarget)).toBe('workbench');
		expect(collaborationTargetPanel(statTarget)).toBe('b');
		expect(collaborationTargetLabel(parameterCollaborationTarget('final-factor'))).toBe(
			'Parameters · Final factor'
		);
		expect(collaborationTargetSurface('buffs')).toBe('buffs');
		expect(collaborationTargetPanel('parameters')).toBeNull();
		expect(collaborationTargetLabel(null)).toBe('Editing');
	});
});

describe('anonymous collaboration identity', () => {
	it('is deterministic within a build and salted between builds', () => {
		expect(collaborationAlias('build-a', 'user-1')).toBe(
			collaborationAlias('build-a', 'user-1')
		);
		expect(collaborationColor('build-a', 'user-1')).toBe(
			collaborationColor('build-a', 'user-1')
		);
		expect(collaborationAlias('build-a', 'user-1')).not.toBe(
			collaborationAlias('build-b', 'user-1')
		);
	});
});

describe('aggregateCollaborationParticipants', () => {
	it('ages out a participant without receiving another subscription update', () => {
		const updatedAt = 100_000;
		const rows = [presence({ $updatedAt: new Date(updatedAt) })];
		const at = (now: number) =>
			aggregateCollaborationParticipants(rows, {
				slug: 'build', selfUserId: null, selfRole: 'viewer', now
			});
		const first = at(updatedAt);
		expect(first.participants).toHaveLength(1);
		expect(first.expiresAt).toBe(updatedAt + COLLABORATION_STALE_AFTER_MS + 1);
		expect(at(first.expiresAt)).toEqual({ participants: [], expiresAt: Infinity });
	});

	it('groups duplicate sessions by Jazz identity and uses the newest editing target', () => {
		const { participants } = aggregateCollaborationParticipants(
			[
				presence({
					id: 'older-edit',
					session_id: 'tab-a',
					target: 'stat:base:attack:flat',
					lastSeenAt: new Date(90_000)
				}),
				presence({
					id: 'newer-edit',
					session_id: 'tab-b',
					target: 'parameter:target',
					lastSeenAt: new Date(99_000)
				}),
				presence({
					id: 'newest-view',
					session_id: 'tab-c',
					mode: 'view',
					target: 'buffs',
					lastSeenAt: new Date(100_000)
				})
			],
			{ slug: 'build', selfUserId: 'user-1', selfRole: 'creator', now: 100_000 }
		);

		expect(participants).toHaveLength(1);
		expect(participants[0]).toMatchObject({
			id: 'user-1',
			mode: 'edit',
			role: 'creator',
			target: 'parameter:target',
			isSelf: true,
			lastSeenAt: 100_000
		});
		expect(participants[0]?.sessionIds).toEqual(['tab-a', 'tab-b', 'tab-c']);
	});

	it('keeps viewers in the roster but strips their targets', () => {
		const { participants } = aggregateCollaborationParticipants(
			[
				presence({
					user_id: 'viewer',
					mode: 'view',
					target: 'stat:a:critical:flat'
				})
			],
			{ slug: 'build', selfUserId: 'editor', selfRole: 'editor', now: 100_000 }
		);

		expect(participants[0]).toMatchObject({
			id: 'viewer',
			role: 'viewer',
			mode: 'view',
			target: null,
			isSelf: false
		});
	});

	it('filters hidden, stale, invalid, and implausibly future rows', () => {
		const { participants } = aggregateCollaborationParticipants(
			[
				presence({ id: 'hidden', user_id: 'hidden', visible: false }),
				presence({
					id: 'stale',
					user_id: 'stale',
					lastSeenAt: new Date(100_000 - COLLABORATION_STALE_AFTER_MS - 1)
				}),
				presence({ id: 'invalid-date', user_id: 'invalid', lastSeenAt: 'never' }),
				presence({
					id: 'future',
					user_id: 'future',
					lastSeenAt: new Date(100_000 + COLLABORATION_STALE_AFTER_MS + 1)
				}),
				presence({ id: 'active', user_id: 'active' })
			],
			{ slug: 'build', selfUserId: null, selfRole: 'viewer', now: 100_000 }
		);

		expect(participants.map(({ id }) => id)).toEqual(['active']);
	});

	it('uses Jazz system update time instead of a client-supplied heartbeat when available', () => {
		const { participants } = aggregateCollaborationParticipants(
			[
				presence({
					id: 'forged-client-time',
					user_id: 'active',
					lastSeenAt: new Date('2100-01-01T00:00:00.000Z'),
					$updatedAt: new Date(100_000)
				}),
				presence({
					id: 'stale-system-time',
					user_id: 'stale',
					lastSeenAt: new Date(100_000),
					$updatedAt: new Date(100_000 - COLLABORATION_STALE_AFTER_MS - 1)
				})
			],
			{ slug: 'build', selfUserId: null, selfRole: 'viewer', now: 100_000 }
		);

		expect(participants.map(({ id }) => id)).toEqual(['active']);
	});

	it('sorts the current identity first, then active editors before viewers', () => {
		const { participants } = aggregateCollaborationParticipants(
			[
				presence({ id: 'viewer', user_id: 'viewer', mode: 'view' }),
				presence({ id: 'editor', user_id: 'editor' }),
				presence({ id: 'self', user_id: 'self', mode: 'view' })
			],
			{ slug: 'build', selfUserId: 'self', selfRole: 'viewer', now: 100_000 }
		);

		expect(participants.map(({ id }) => id)).toEqual(['self', 'editor', 'viewer']);
	});
});

describe('presence display', () => {
	const options = { slug: 'demo', selfRole: 'viewer', selfUserId: null, now: 100_000 } as const;

	it('drops an expired editing target while another tab remains visible', () => {
		const rows = [
			presence({ lastSeenAt: new Date(90_000) }),
			presence({ id: 'view', session_id: 'session-2', mode: 'view' })
		];
		const { participants, expiresAt } = aggregateCollaborationParticipants(rows, options);
		expect(participants[0]?.mode).toBe('edit');
		expect(expiresAt).toBe(90_000 + COLLABORATION_STALE_AFTER_MS + 1);
		const next = aggregateCollaborationParticipants(rows, { ...options, now: expiresAt });
		expect(next.participants[0]).toMatchObject({ mode: 'view', target: null });
		expect(next.expiresAt).toBe(100_000 + COLLABORATION_STALE_AFTER_MS + 1);
	});

	it('renews expiry without invalidating field indicators on every heartbeat', () => {
		const first = aggregateCollaborationParticipants([presence()], options);
		const second = aggregateCollaborationParticipants(
			[presence({ $updatedAt: new Date(110_000) })],
			{ ...options, now: 110_000 }
		);
		const moved = aggregateCollaborationParticipants([presence({ target: 'buffs' })], options);
		expect(second.expiresAt).toBe(first.expiresAt + 10_000);
		expect(sameCollaborationActivity(first.participants, second.participants)).toBe(true);
		expect(sameCollaborationActivity(first.participants, moved.participants)).toBe(false);
		expect(sameCollaborationActivity(first.participants, [])).toBe(false);
	});
});

describe('presence publisher', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	const initial = { mode: 'edit', target: null } as const;
	const moved = { mode: 'edit', target: 'parameters' } as const;

	function presenceStore() {
		return {
			insert: vi.fn(() => ({ id: 'row', confirmed: Promise.resolve() })),
			update: vi.fn(async () => {}),
			remove: vi.fn(async () => {})
		};
	}

	it('coalesces rapid focus changes and treats the final write as a heartbeat', async () => {
		const store = presenceStore();
		const session = startCollaborationPresence(initial, store);
		await vi.advanceTimersByTimeAsync(2_000);
		for (let i = 0; i < 8; i++) {
			session.change(i % 2 ? moved : { mode: 'edit', target: 'workbench' });
			await vi.advanceTimersByTimeAsync(35);
		}
		await vi.advanceTimersByTimeAsync(100);
		expect(store.update).toHaveBeenCalledExactlyOnceWith(
			'row', expect.objectContaining({ ...moved, lastSeenAt: expect.any(Date) })
		);
		await vi.advanceTimersByTimeAsync(COLLABORATION_HEARTBEAT_MS - 1_000);
		expect(store.update).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1_000);
		expect(store.update).toHaveBeenCalledTimes(2);
		session.stop();
	});

	it('keeps the heartbeat deadline when focus returns to the original field', async () => {
		const store = presenceStore();
		const session = startCollaborationPresence(initial, store);
		await vi.advanceTimersByTimeAsync(COLLABORATION_HEARTBEAT_MS - 50);
		session.change(moved);
		await vi.advanceTimersByTimeAsync(20);
		session.change(initial);
		await vi.advanceTimersByTimeAsync(30);
		expect(store.update).toHaveBeenCalledExactlyOnceWith('row', expect.objectContaining(initial));
		session.stop();
	});

	it('uses the latest activity after a slow join and stops cleanly during a pending update', async () => {
		const store = presenceStore();
		const join = Promise.withResolvers<void>();
		const update = Promise.withResolvers<void>();
		store.insert.mockReturnValueOnce({ id: 'slow', confirmed: join.promise });
		store.update.mockReturnValueOnce(update.promise);
		const session = startCollaborationPresence(initial, store);
		session.change(moved);
		session.change({ mode: 'view', target: null });
		await vi.advanceTimersByTimeAsync(1_000);
		expect(store.update).not.toHaveBeenCalled();
		join.resolve();
		await vi.advanceTimersByTimeAsync(1);
		expect(store.update).toHaveBeenCalledExactlyOnceWith(
			'slow', expect.objectContaining({ mode: 'view', target: null })
		);
		session.stop();
		session.stop();
		update.resolve();
		await vi.advanceTimersByTimeAsync(COLLABORATION_HEARTBEAT_MS);
		expect(store.remove).toHaveBeenCalledExactlyOnceWith('slow');
		expect(store.update).toHaveBeenCalledTimes(1);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('retries rejected joins with the latest activity and cancels a pending move on hide', async () => {
		const store = presenceStore();
		store.insert.mockReturnValueOnce({ id: 'denied', confirmed: Promise.reject(new Error()) });
		const session = startCollaborationPresence(initial, store);
		await vi.advanceTimersByTimeAsync(1);
		session.change(moved);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(store.insert).toHaveBeenCalledTimes(2);
		expect(store.insert).toHaveBeenLastCalledWith(expect.objectContaining(moved));
		session.change(initial);
		session.stop();
		await vi.advanceTimersByTimeAsync(COLLABORATION_HEARTBEAT_MS);
		expect(store.remove).toHaveBeenCalledExactlyOnceWith('row');
		expect(store.update).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(0);
	});

	it('rejoins after a rejected heartbeat without repeatedly updating the missing row', async () => {
		const store = presenceStore();
		store.update.mockRejectedValueOnce(new Error('row expired'));
		store.remove.mockRejectedValueOnce(new Error('already removed'));
		const session = startCollaborationPresence(initial, store);
		await vi.advanceTimersByTimeAsync(COLLABORATION_HEARTBEAT_MS);
		expect(store.remove).toHaveBeenCalledExactlyOnceWith('row');
		store.insert.mockReturnValueOnce({ id: 'new', confirmed: Promise.resolve() });
		session.change(moved);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(store.insert).toHaveBeenLastCalledWith(expect.objectContaining(moved));
		expect(store.update).toHaveBeenCalledTimes(1);
		session.stop();
		expect(store.remove).toHaveBeenLastCalledWith('new');
	});
});
