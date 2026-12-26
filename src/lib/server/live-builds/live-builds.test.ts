import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDefaultState } from '#lib/calculator/model.js';
import { createSnapshotEnvelope } from '#lib/calculator/snapshot-codec.js';
import { buildLiveBuildChanges } from '#lib/live-builds/client.js';
import type { JsonValue } from '#lib/live-builds/contracts.js';
import permissions from '#lib/jazz.permissions.json' with { type: 'json' };
import type { LiveBuildPresence, LiveBuild } from '#lib/jazz.generated.js';

import { createEditSecret, editSecretMatches, hashEditSecret } from './crypto.js';
import { decodeStoredEnvelope, encodeStoredEnvelope, normalizeSnapshotEnvelope } from './envelope.js';
import { LiveBuildError } from './errors.js';
import {
	MAX_LIVE_BUILD_PATCH_CHANGES,
	applyLiveBuildChanges,
	parsePatchChanges
} from './json-patch.js';
import { JazzLiveBuildRepository, LiveBuildTransaction } from './repository.js';
import { requireLiveBuildActor } from './auth.js';
import { createDeviceRequest, useTestJazz } from './test-jazz.js';
import {
	LIVE_BUILD_PRESENCE_RETENTION_HOURS,
	cleanupExpiredLiveBuilds,
	listLiveBuilds
} from './service.js';

useTestJazz();

afterEach(() => {
	vi.restoreAllMocks();
});

function mutateEveryJsonLeaf(value: JsonValue): JsonValue {
	if (value === null) return true;
	if (typeof value === 'string') return `${value}-changed`;
	if (typeof value === 'number') return value + 1;
	if (typeof value === 'boolean') return !value;
	if (Array.isArray(value)) return value.map(mutateEveryJsonLeaf);
	return Object.fromEntries(
		Object.entries(value).map(([key, child]) => [key, mutateEveryJsonLeaf(child)])
	);
}

function presenceCandidate(index: number, lastSeenAt: Date): LiveBuildPresence {
	return {
		id: `presence-${index}`,
		build_id: `build-${index}`,
		generation: 1,
		user_id: `user-${index}`,
		session_id: `session-${index}`,
		mode: 'edit',
		target: null,
		visible: true,
		lastSeenAt
	};
}

function cleanupCandidate(index: number): LiveBuild {
	return {
		id: `build-${index}`,
		publicSlug: String(index).padStart(32, '0'),
		title: `Build ${index}`,
		creator_id: 'creator',
		envelope: new Uint8Array(),
		stateVersion: 2,
		formulaRevision: '1',
		revision: 1,
		editGeneration: 1,
		pinned: false,
		lastEditedAt: new Date('2026-01-01T00:00:00.000Z'),
		expiresAt: new Date('2026-01-31T00:00:00.000Z')
	};
}

describe('live build edit capabilities', () => {
	it('uses a fixed-size random secret and constant-time hash comparison', () => {
		const secret = createEditSecret();
		const hash = hashEditSecret(secret);
		expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(hash).toMatch(/^[a-f0-9]{64}$/);
		expect(editSecretMatches(secret, hash)).toBe(true);
		expect(editSecretMatches(createEditSecret(), hash)).toBe(false);
	});
});

describe('live build envelopes', () => {
	it('normalizes, compresses and restores a calculator snapshot', () => {
		const snapshot = createSnapshotEnvelope({ title: ' Raid build ', state: createDefaultState() });
		const normalized = normalizeSnapshotEnvelope(snapshot, { title: 'Raid build' });
		const frozenSummary = normalized.frozenSummary as {
			results: { base: { avg: string } };
		};
		frozenSummary.results.base.avg = 'historical-result';
		const restored = decodeStoredEnvelope(encodeStoredEnvelope(normalized));
		expect(restored).toEqual(normalized);
		expect(
			(restored.frozenSummary as { results: { base: { avg: string } } }).results.base.avg
		).toBe('historical-result');
	});
});

describe('owned live build discovery', () => {
	it('lists active owned builds newest first without decoding their snapshot bytes', async () => {
		const actor = await requireLiveBuildActor(await createDeviceRequest());
		const actorId = actor.identity.subject;
		const now = new Date('2026-02-01T00:00:00.000Z');
		// The empty envelopes in these rows would fail if listing tried to decode them.
		const older = {
			...cleanupCandidate(11),
			creator_id: actorId,
			title: 'Older active build',
			lastEditedAt: new Date('2026-01-10T00:00:00.000Z'),
			expiresAt: new Date('2026-02-09T00:00:00.000Z')
		};
		const newest = {
			...cleanupCandidate(12),
			creator_id: actorId,
			title: 'Newest active build',
			lastEditedAt: new Date('2026-01-20T00:00:00.000Z'),
			expiresAt: new Date('2026-02-19T00:00:00.000Z')
		};
		const pinned = {
			...cleanupCandidate(13),
			creator_id: actorId,
			title: 'Pinned active build',
			pinned: true,
			lastEditedAt: new Date('2026-01-15T00:00:00.000Z'),
			expiresAt: new Date('2026-01-01T00:00:00.000Z')
		};
		const expired = {
			...cleanupCandidate(14),
			creator_id: actorId,
			title: 'Expired build',
			lastEditedAt: new Date('2026-01-25T00:00:00.000Z'),
			expiresAt: now
		};
		const anotherCreator = {
			...cleanupCandidate(15),
			title: 'Someone else\'s build',
			creator_id: 'someone-else',
			lastEditedAt: new Date('2026-01-30T00:00:00.000Z'),
			expiresAt: new Date('2026-03-01T00:00:00.000Z')
		};
		const listByCreator = vi
			.spyOn(JazzLiveBuildRepository.prototype, 'listBuildsByCreator')
			.mockResolvedValue([expired, older, anotherCreator, pinned, newest]);

		const result = await listLiveBuilds(actor, now);

		expect(listByCreator).toHaveBeenCalledWith(actorId);
		expect(result.builds.map((build) => build.title)).toEqual([
			'Newest active build',
			'Pinned active build',
			'Older active build'
		]);
		expect(result.builds.every((build) => build.role === 'creator')).toBe(true);
		expect(result.builds.every((build) => !('editSecret' in build))).toBe(true);
	});
});

describe('live build leaf patches', () => {
	it('allows one patch to carry every normalized calculator leaf', () => {
		const before = createSnapshotEnvelope({ title: 'Build', state: createDefaultState() });
		const after = structuredClone(before);
		after.title = 'Changed build';
		after.state = mutateEveryJsonLeaf(
			before.state as unknown as JsonValue
		) as unknown as typeof after.state;

		const changes = buildLiveBuildChanges(before, after);
		expect(changes).toHaveLength(144);
		expect(MAX_LIVE_BUILD_PATCH_CHANGES).toBeGreaterThan(changes.length);
		expect(parsePatchChanges(changes)).toEqual(changes);
	});

	it('accepts 256 unique changes but rejects a larger patch', () => {
		const changes = Array.from({ length: MAX_LIVE_BUILD_PATCH_CHANGES }, (_, index) => ({
			path: `/state/synthetic/${index}`,
			before: null,
			after: index
		}));
		expect(parsePatchChanges(changes)).toHaveLength(MAX_LIVE_BUILD_PATCH_CHANGES);
		expect(() =>
			parsePatchChanges([
				...changes,
				{ path: '/state/synthetic/overflow', before: null, after: true }
			])
		).toThrow(LiveBuildError);
	});

	it('merges an unchanged leaf even when the base revision is stale', () => {
		const current = {
			title: 'Build',
			state: { stats: { attack: ['100', '0%'] }, settings: { bossWeight: 0.5 } }
		};
		const changes = parsePatchChanges([
			{ path: '/state/stats/attack/0', before: '100', after: '125' }
		]);
		const result = applyLiveBuildChanges(current, changes);
		expect(result.changed).toBe(true);
		expect(result.conflictingPaths).toEqual([]);
		expect(result.next.state.stats.attack[0]).toBe('125');
		expect(result.next.state.settings.bossWeight).toBe(0.5);
	});

	it('reports a same-field conflict without overwriting the shared value', () => {
		const current = { title: 'Build', state: { value: 200 } };
		const changes = parsePatchChanges([
			{ path: '/state/value', before: 100, after: 150 }
		]);
		const result = applyLiveBuildChanges(current, changes);
		expect(result.changed).toBe(false);
		expect(result.conflictingPaths).toEqual(['/state/value']);
		expect(result.next.state.value).toBe(200);
	});

	it('rejects metadata and prototype paths', () => {
		expect(() =>
			parsePatchChanges([{ path: '/formulaRevision', before: '1', after: '2' }])
		).toThrow(LiveBuildError);
		expect(() =>
			parsePatchChanges([{ path: '/state/__proto__/polluted', before: false, after: true }])
		).toThrow(LiveBuildError);
	});
});

describe('expired live build cleanup', () => {
	it('keeps rows pinned or edited after the expiry scan', async () => {
		const now = new Date('2026-02-01T00:00:00.000Z');
		vi.spyOn(JazzLiveBuildRepository.prototype, 'findExpiredBuilds')
			.mockResolvedValue([{ id: 'pinned' }, { id: 'edited' }]);
		vi.spyOn(LiveBuildTransaction.prototype, 'findBuildRetention')
			.mockImplementation(async (id) => ({
				pinned: id === 'pinned',
				expiresAt: id === 'pinned' ? now : new Date(now.getTime() + 1)
			}));
		const remove = vi.spyOn(LiveBuildTransaction.prototype, 'deleteBuildAndChildren');
		vi.spyOn(JazzLiveBuildRepository.prototype, 'findStalePresence').mockResolvedValue([]);
		await expect(cleanupExpiredLiveBuilds(now)).resolves.toMatchObject({
			examined: 2, deleted: 0, failed: 0
		});
		expect(remove).not.toHaveBeenCalled();
	});

	it('drains multiple pages and isolates a row deletion failure', async () => {
		const rows = [cleanupCandidate(1), cleanupCandidate(2), cleanupCandidate(3)];
		const deletedIds = new Set<string>();
		vi.spyOn(JazzLiveBuildRepository.prototype, 'findExpiredBuilds').mockImplementation(
			async (_now, limit, offset = 0) =>
				rows.filter((row) => !deletedIds.has(row.id)).slice(offset, offset + limit)
		);
		vi.spyOn(LiveBuildTransaction.prototype, 'findBuildRetention').mockImplementation(
			async (id) => rows.find((row) => row.id === id && !deletedIds.has(id)) ?? null
		);
		const deleteBuild = vi
			.spyOn(LiveBuildTransaction.prototype, 'deleteBuildAndChildren')
			.mockImplementation(async (id) => {
				if (id === rows[0].id) throw new Error('poison row');
				deletedIds.add(id);
			});
		vi.spyOn(JazzLiveBuildRepository.prototype, 'findStalePresence').mockResolvedValue([]);

		await expect(
			cleanupExpiredLiveBuilds(new Date('2026-02-01T00:00:00.000Z'), 1, {
				runtimeBudgetMs: 1_000,
				clock: () => 0
			})
		).resolves.toEqual({
			examined: 3,
			deleted: 2,
			failed: 1,
			presenceExamined: 0,
			presenceDeleted: 0,
			presenceFailed: 0
		});
		expect(deleteBuild).toHaveBeenCalledTimes(3);
	});

	it('stops starting new cleanup work when its runtime budget is spent', async () => {
		const rows = [cleanupCandidate(4), cleanupCandidate(5)];
		const deletedIds = new Set<string>();
		let elapsed = 0;
		vi.spyOn(JazzLiveBuildRepository.prototype, 'findExpiredBuilds').mockImplementation(
			async (_now, limit, offset = 0) =>
				rows.filter((row) => !deletedIds.has(row.id)).slice(offset, offset + limit)
		);
		vi.spyOn(LiveBuildTransaction.prototype, 'findBuildRetention').mockImplementation(
			async (id) => rows.find((row) => row.id === id && !deletedIds.has(id)) ?? null
		);
		vi.spyOn(LiveBuildTransaction.prototype, 'deleteBuildAndChildren').mockImplementation(
			async (id) => {
				deletedIds.add(id);
				elapsed = 100;
			}
		);

		await expect(
			cleanupExpiredLiveBuilds(new Date('2026-02-01T00:00:00.000Z'), 1, {
				runtimeBudgetMs: 50,
				clock: () => elapsed
			})
		).resolves.toEqual({
			examined: 1,
			deleted: 1,
			failed: 0,
			presenceExamined: 0,
			presenceDeleted: 0,
			presenceFailed: 0
		});
		expect(deletedIds).toEqual(new Set([rows[0].id]));
	});

	it('removes presence older than 24 hours and isolates a row deletion failure', async () => {
		const now = new Date('2026-02-01T00:00:00.000Z');
		const rows = [
			presenceCandidate(1, new Date('2026-01-30T00:00:00.000Z')),
			presenceCandidate(2, new Date('2026-01-30T01:00:00.000Z')),
			presenceCandidate(3, new Date('2026-01-30T02:00:00.000Z'))
		];
		const deletedIds = new Set<string>();
		vi.spyOn(JazzLiveBuildRepository.prototype, 'findExpiredBuilds').mockResolvedValue([]);
		const findStale = vi
			.spyOn(JazzLiveBuildRepository.prototype, 'findStalePresence')
			.mockImplementation(async (_staleBefore, limit, offset = 0) =>
				rows.filter((row) => !deletedIds.has(row.id)).slice(offset, offset + limit)
			);
		vi.spyOn(LiveBuildTransaction.prototype, 'deleteStalePresence').mockImplementation(
			async (presenceId) => {
				if (presenceId === rows[0].id) throw new Error('poison presence row');
				deletedIds.add(presenceId);
				return true;
			}
		);

		await expect(
			cleanupExpiredLiveBuilds(now, 1, { runtimeBudgetMs: 1_000, clock: () => 0 })
		).resolves.toEqual({
			examined: 0,
			deleted: 0,
			failed: 0,
			presenceExamined: 3,
			presenceDeleted: 2,
			presenceFailed: 1
		});
		expect(findStale).toHaveBeenCalledWith(
			new Date(now.getTime() - LIVE_BUILD_PRESENCE_RETENTION_HOURS * 60 * 60 * 1000),
			1,
			expect.any(Number)
		);
	});
});

describe('Jazz live build permissions', () => {
	it('allows public payload and presence reads while keeping durable build tables server-only', () => {
		const { liveBuilds, liveBuildEditors, liveBuildEditCapabilities, liveBuildPresence } = permissions.tables;
		const denied = { insert: 'false', update: 'false', delete: 'false' };
		expect(liveBuilds).toEqual({ ...denied, read: 'true', readHistory: 'false' });
		expect(liveBuildEditors).toEqual({ ...denied, read: 'false' });
		expect(liveBuildEditCapabilities).toEqual({ ...denied, read: 'false' });
		expect(liveBuildPresence).toMatchObject({ read: 'true', readHistory: 'false' });
	});
});
