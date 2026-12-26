import { describe, expect, it } from 'vitest';

import { JAZZ_BASE_PATH } from '#lib/jazz-runtime-config.js';
import { getLiveBuildJazzContext } from '#lib/server/live-builds/jazz-context.js';
import { useTestJazz } from '#lib/server/live-builds/test-jazz.js';

import { GET } from './+server.js';

useTestJazz();

function get(path = '') {
	const request = new Request(`https://example.test${JAZZ_BASE_PATH}/${path}`);
	return GET({ request, params: { path } } as Parameters<typeof GET>[0]);
}

describe('Jazz sync route', () => {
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
});
