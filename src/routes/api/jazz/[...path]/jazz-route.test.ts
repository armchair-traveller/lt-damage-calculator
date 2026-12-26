import { afterEach, describe, expect, it, vi } from 'vitest';

import { JAZZ_BASE_PATH } from '#lib/jazz-runtime-config.js';
import { getLiveBuildJazzContext } from '#lib/server/live-builds/jazz-context.js';
import { useTestJazz } from '#lib/server/live-builds/test-jazz.js';

import { GET } from './+server.js';

useTestJazz();

function get(path = '', headers?: HeadersInit) {
	const request = new Request(`https://example.test${JAZZ_BASE_PATH}/${path}`, { headers });
	return GET({ request, params: { path } } as Parameters<typeof GET>[0]);
}

describe('Jazz sync route', () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('exposes only the app ID for device proof scoping', async () => {
		const response = await get();
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		await expect(response.json()).resolves.toEqual({ appId: getLiveBuildJazzContext().appId });
	});

	it('does not forward administrative requests to the core', async () => {
		const response = await get(`apps/${getLiveBuildJazzContext().appId}/admin/accounts`);
		expect(response.status).toBe(404);
	});

	it('offers HTTP streaming to the local client', async () => {
		vi.stubEnv('VERCEL_ENV', 'development');
		const response = await get(`apps/${getLiveBuildJazzContext().appId}/ws`);
		expect(response.status).toBe(426);
		expect(response.headers.get('x-jazz-stream')).toBe('1');
	});

	it('advertises WebSockets on Vercel and rejects another origin before upgrading', async () => {
		vi.stubEnv('VERCEL', '1');
		vi.stubEnv('VERCEL_ENV', 'production');
		const path = `apps/${getLiveBuildJazzContext().appId}/ws`;
		const probe = await get(path);
		expect(probe.status).toBe(426);
		expect(probe.headers.has('x-jazz-stream')).toBe(false);

		const rejected = await get(path, { upgrade: 'websocket', origin: 'https://another.test' });
		expect(rejected.status).toBe(403);
	});
});
