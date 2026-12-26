import { dev } from '$app/env';
import { JAZZ_ADMIN_SECRET, JAZZ_PUBLIC_URLS, JAZZ_SERVER_URL } from '$app/env/private';
import { PUBLIC_JAZZ_APP_ID } from '$app/env/public';
import { files, remote, sqlite, type CreateJazzOptions } from 'jazz-tools/backend';

import { LiveBuildError } from './errors.js';

export function getLiveBuildConfig(): Pick<CreateJazzOptions, 'store' | 'publicUrl'> {
	if (dev) return { store: sqlite({ path: '.jazz', blobs: files() }) };
	if (!PUBLIC_JAZZ_APP_ID || !JAZZ_SERVER_URL || !JAZZ_ADMIN_SECRET) {
		throw new LiveBuildError(503, 'service_unavailable', 'Live sharing is not configured.');
	}
	return {
		store: remote({
			appId: PUBLIC_JAZZ_APP_ID,
			url: JAZZ_SERVER_URL,
			secret: JAZZ_ADMIN_SECRET
		}),
		publicUrl: JAZZ_PUBLIC_URLS
	};
}
