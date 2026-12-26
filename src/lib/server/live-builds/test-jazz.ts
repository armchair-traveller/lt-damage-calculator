import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';

import { createJazzClient, remote, type Jazz } from 'jazz-tools/backend';
import { startLocalJazzServer } from 'jazz-tools/testing';
import { beforeAll, vi } from 'vitest';

import { app } from '#lib/jazz.generated.js';
import permissions from '#lib/jazz.permissions.json' with { type: 'json' };

import * as config from './config.js';
import { getLiveBuildJazzContext, shutdownLiveBuildJazzContext } from './jazz-context.js';

export function useTestJazz() {
	beforeAll(async () => {
		const core = await startLocalJazzServer({
			appId: randomUUID(),
			inMemory: true,
			// Use the same device-key policy as a fresh production core.
			classicalKeys: null
		});
		const store = remote({ appId: core.appId, url: core.url, secret: core.adminSecret });
		const settings = vi.spyOn(config, 'getLiveBuildConfig').mockReturnValue({ store });
		await getLiveBuildJazzContext().ready();

		return async () => {
			await shutdownLiveBuildJazzContext();
			settings.mockRestore();
			await core.stop();
		};
	}, 20_000);
}

// Mint a real device proof against the same backend and policies used in production.
export async function createDeviceRequest({
	jazz = getLiveBuildJazzContext(),
	deviceKey
}: { jazz?: Jazz; deviceKey?: string } = {}) {
	const server = createServer((req, res) => jazz.nodeHandler(req, res));
	server.listen(0, '127.0.0.1');
	try {
		await once(server, 'listening');
		const address = server.address();
		if (!address || typeof address === 'string') throw new Error('No test server address');
		const serverUrl = `http://127.0.0.1:${address.port}${jazz.basePath}`;
		const client = await createJazzClient({
			app,
			permissions,
			serverUrl,
			scope: (await jazz.ready()).appId,
			driver: { type: 'memory' },
			initial: deviceKey ? undefined : 'device'
		});
		try {
			if (deviceKey) await client.restoreDeviceAccount(deviceKey);
			const proof = client.db.getDeviceAccountProof();
			if (!proof) throw new Error('Could not mint a device proof');
			return new Request(new URL('/api/live-builds', serverUrl), {
				headers: { authorization: `Bearer ${proof}` }
			});
		} finally {
			await client.close();
		}
	} finally {
		server.close();
		server.closeAllConnections();
	}
}
