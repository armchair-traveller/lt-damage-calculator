import { acceptDeviceAccounts, createJazz, memory } from 'jazz-tools/backend';
import { describe, expect, it } from 'vitest';

import { app } from '#lib/jazz.generated.js';
import permissions from '#lib/jazz.permissions.json' with { type: 'json' };
import { createDefaultState } from '#lib/calculator/model.js';
import { createSnapshotEnvelope } from '#lib/calculator/snapshot-codec.js';
import { createDeviceRequest, useTestJazz } from '#lib/server/live-builds/test-jazz.js';

import { GET, POST } from './+server.js';

useTestJazz();

describe('GET /api/live-builds', () => {
	it('requires a Jazz identity proof', async () => {
		const response = await GET({
			request: new Request('https://example.test/api/live-builds')
		} as Parameters<typeof GET>[0]);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toMatchObject({
			error: { code: 'unauthorized' }
		});
	});

	it('rejects a valid device proof issued for another app', async ({ onTestFinished }) => {
		const otherApp = createJazz({
			app,
			permissions,
			store: memory(),
			authenticate: acceptDeviceAccounts
		});
		onTestFinished(() => otherApp.close());
		const request = await createDeviceRequest({ jazz: otherApp });
		const response = await GET({ request } as Parameters<typeof GET>[0]);
		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toMatchObject({ error: { code: 'unauthorized' } });
	});

	it('returns the current identity\'s active builds without caching', async () => {
		const request = await createDeviceRequest();
		const snapshot = createSnapshotEnvelope({
			title: 'Recovered build',
			state: createDefaultState()
		});
		const created = await POST({
			url: new URL(request.url),
			request: new Request(request, {
				method: 'POST',
				body: JSON.stringify({ title: snapshot.title, snapshot })
			})
		} as Parameters<typeof POST>[0]);
		expect(created.status).toBe(201);

		const response = await GET({ request } as Parameters<typeof GET>[0]);
		const body = await response.json();

		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		expect(body.builds).toHaveLength(1);
		const { publicSlug, title, revision, pinned, lastEditedAt, expiresAt } = (await created.json()).build;
		expect(body.builds[0]).toEqual({
			publicSlug, title, revision, pinned, lastEditedAt, expiresAt, role: 'creator'
		});
	});
});
