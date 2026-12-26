import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	LiveBuildApiError,
	buildLiveBuildChanges,
	fetchLiveBuild,
	listLiveBuilds,
	mergeLiveBuildContent,
	needsLiveRefresh,
	patchLiveBuild,
	sameLiveContent
} from './client.js';
import type { LiveBuildContent, LiveBuildResource, SnapshotEnvelopeV1 } from './contracts.js';
import { createDefaultState } from '#lib/calculator/model.js';

function envelope(): SnapshotEnvelopeV1 {
	return {
		version: 1,
		title: 'Raid build',
		createdAt: '2026-08-05T00:00:00.000Z',
		stateVersion: 2,
		formulaRevision: '1',
		state: createDefaultState()
	};
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('listLiveBuilds', () => {
	it('authenticates an owned-build list request with the current Jazz identity', async () => {
		const getDeviceAccountProof = vi.fn(() => 'identity-proof');
		const fetchMock = vi.fn(async (_input: RequestInfo | URL, _options?: RequestInit) =>
			new Response(JSON.stringify({ builds: [] }), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', fetchMock);

		await expect(
			listLiveBuilds({ getDeviceAccountProof })
		).resolves.toEqual({ builds: [] });
		expect(getDeviceAccountProof).toHaveBeenCalledExactlyOnceWith();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [path, options] = fetchMock.mock.calls[0]!;
		expect(path).toBe('/api/live-builds');
		expect(options?.method).toBeUndefined();
		expect(new Headers(options?.headers).get('authorization')).toBe('Bearer identity-proof');
	});

	it('never sends a request if the device account cannot prove its identity', async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);

		await expect(listLiveBuilds({ getDeviceAccountProof: () => null })).rejects.toThrow(
			'This device does not have a writable sharing identity.'
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe('buildLiveBuildChanges', () => {
	it('emits leaf changes for independent calculator fields', () => {
		const before = envelope();
		const originalAttack = before.state.stats.attack[0];
		const after = structuredClone(before);
		after.state.stats.attack[0] = '12345';
		after.state.settings.bossWeight = 0.75;

		expect(buildLiveBuildChanges(before, after)).toEqual([
			{ path: '/state/settings/bossWeight', before: 0.5, after: 0.75 },
			{ path: '/state/stats/attack/0', before: originalAttack, after: '12345' }
		]);
	});

	it('returns no changes for structurally equal envelopes', () => {
		const before = envelope();
		expect(buildLiveBuildChanges(before, structuredClone(before))).toEqual([]);
	});
});

describe('mergeLiveBuildContent', () => {
	it('merges simultaneous edits to the two inputs of a stat without echoing the other edit', () => {
		const base = envelope();
		const local = structuredClone(base);
		const remote = structuredClone(base);
		local.state.stats.attack[0] = '12345';
		remote.state.stats.attack[1] = '27%';

		const { content, conflict } = mergeLiveBuildContent(base, local, remote);
		expect(conflict).toBe(false);
		expect(content.state.stats.attack).toEqual(['12345', '27%']);
		expect(buildLiveBuildChanges(remote, content)).toEqual([
			{ path: '/state/stats/attack/0', before: base.state.stats.attack[0], after: '12345' }
		]);
	});

	it('carries only edits made during a PATCH onto the acknowledged server version', () => {
		const sent = envelope();
		sent.state.stats.attack[0] = '123';
		const local = structuredClone(sent);
		local.state.stats.attack[0] = '1234';
		const accepted = structuredClone(sent);
		accepted.title = 'Renamed elsewhere';
		accepted.state.settings.bossWeight = 0.75;

		const { content, conflict } = mergeLiveBuildContent(sent, local, accepted);
		expect(conflict).toBe(false);
		expect(content.title).toBe(accepted.title);
		expect(content.state.settings.bossWeight).toBe(0.75);
		expect(buildLiveBuildChanges(accepted, content)).toEqual([
			{ path: '/state/stats/attack/0', before: '123', after: '1234' }
		]);

		// The follow-up PATCH also picked up an independent edit from the other device.
		const next = structuredClone(content);
		next.state.settings.bossWeight = 0.6;
		const settled = mergeLiveBuildContent(content, structuredClone(content), next);
		expect(settled.conflict).toBe(false);
		expect(sameLiveContent(settled.content, next)).toBe(true);
		expect(buildLiveBuildChanges(next, settled.content)).toEqual([]);
	});

	it('accepts identical edits without a conflict or another write', () => {
		const base = envelope();
		const local = structuredClone(base);
		local.title = 'Same title';
		local.state.stats.attack[0] = '321';
		const remote = structuredClone(local);
		remote.state.settings.bossWeight = 0.75;

		const { content, conflict } = mergeLiveBuildContent(base, local, remote);
		expect(conflict).toBe(false);
		expect(buildLiveBuildChanges(remote, content)).toEqual([]);
	});

	it('preserves a pending local edit when only snapshot metadata changed', () => {
		const base = envelope();
		const local = structuredClone(base);
		local.title = 'Pending rename';
		const remote = structuredClone(base);
		remote.createdAt = '2026-08-06T00:00:00.000Z';
		remote.formulaRevision = '2';

		expect(sameLiveContent(base, remote)).toBe(true);
		const { content, conflict } = mergeLiveBuildContent(base, local, remote);
		expect(conflict).toBe(false);
		expect(buildLiveBuildChanges(remote, content)).toEqual([
			{ path: '/title', before: base.title, after: local.title }
		]);
	});

	it.each(['title', 'attack'])('keeps a local %s divergence for explicit resolution', (field) => {
		const base = envelope();
		const local = structuredClone(base);
		const remote = structuredClone(base);
		function edit(build: LiveBuildContent, value: string) {
			if (field === 'title') build.title = value;
			else build.state.stats.attack[0] = value;
		}
		edit(local, '12345');
		edit(remote, '67890');
		remote.state.settings.bossWeight = 0.75;

		const { content, conflict } = mergeLiveBuildContent(base, local, remote);
		expect(conflict).toBe(true);
		expect(content.state.settings.bossWeight).toBe(0.75);
		expect(buildLiveBuildChanges(remote, content)).toEqual([{
			path: field === 'title' ? '/title' : '/state/stats/attack/0',
			before: '67890',
			after: '12345'
		}]);
	});
});

describe('needsLiveRefresh', () => {
	const current = { revision: 4, editGeneration: 2, pinned: false };

	it('recognizes a new revision, link rotation, pin or unpin independently', () => {
		const pinned = { ...current, pinned: true };
		expect(needsLiveRefresh(current, { ...current, revision: 5 })).toBe(true);
		expect(needsLiveRefresh(current, { ...current, editGeneration: 3 })).toBe(true);
		expect(needsLiveRefresh(current, pinned)).toBe(true);
		expect(needsLiveRefresh(pinned, current)).toBe(true);
	});

	it('ignores duplicate and stale Jazz events, even if an older version looks pinned', () => {
		expect(needsLiveRefresh(current, { ...current })).toBe(false);
		expect(needsLiveRefresh(current, { ...current, revision: 3, pinned: true })).toBe(false);
		expect(needsLiveRefresh(current, { ...current, editGeneration: 1, pinned: true })).toBe(false);
	});
});

describe('live sharing API errors', () => {
	it('retains the current server build and conflicting paths when a PATCH is rejected', async () => {
		const snapshot = envelope();
		const build: LiveBuildResource = {
			publicSlug: 'shared',
			title: snapshot.title,
			snapshot,
			stateVersion: snapshot.stateVersion,
			formulaRevision: snapshot.formulaRevision,
			lastEditedAt: snapshot.createdAt,
			expiresAt: null,
			revision: 4,
			editGeneration: 2,
			pinned: true,
			role: 'editor'
		};
		const conflictingPaths = ['/title'];
		const fetchMock = vi.fn(async () => Response.json({
			error: { code: 'conflict', message: 'This title changed elsewhere.' },
			build,
			conflictingPaths
		}, { status: 409 }));
		vi.stubGlobal('fetch', fetchMock);

		const request = patchLiveBuild({ getDeviceAccountProof: () => 'proof' }, build.publicSlug, {
			baseRevision: 3,
			changes: [{ path: '/title', before: 'Before', after: 'After' }]
		});
		await expect(request).rejects.toBeInstanceOf(LiveBuildApiError);
		await expect(request).rejects.toMatchObject({
			status: 409, code: 'conflict', message: 'This title changed elsewhere.', build, conflictingPaths
		});
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it.each([
		[503, '<html>Unavailable</html>', 'service_unavailable'],
		[400, '{"error":"invalid input"}', 'bad_request'],
		[403, 'null', 'bad_request']
	] as const)('handles unexpected HTTP %i bodies without exposing upstream text', async (status, body, code) => {
		vi.stubGlobal('fetch', async () => new Response(body, { status }));
		await expect(fetchLiveBuild('shared')).rejects.toMatchObject({
			name: 'LiveBuildApiError', status, code,
			message: 'The sharing service returned an unexpected response.'
		});
	});
});
