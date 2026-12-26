import {
	acceptDeviceAccounts,
	createJazz,
	type BackendClientSession,
	type Db,
	type Jazz,
	type PublicSession
} from 'jazz-tools/backend';

import { JAZZ_BASE_PATH } from '#lib/jazz-runtime-config.js';
import { app } from '#lib/jazz.generated.js';
import permissions from '#lib/jazz.permissions.json' with { type: 'json' };

import { getLiveBuildConfig } from './config.js';

let jazz: Jazz | undefined;
let client: Promise<BackendClientSession> | undefined;

export function getLiveBuildJazzContext(): Jazz {
	return (jazz ??= createJazz({
		app,
		permissions,
		...getLiveBuildConfig(),
		basePath: JAZZ_BASE_PATH,
		authenticate: acceptDeviceAccounts
	}));
}

export async function getLiveBuildDb(actor?: PublicSession): Promise<Db> {
	// Share the trusted client, never a device's scoped database, across requests.
	client ??= getLiveBuildJazzContext().createClient().catch((error) => {
		client = undefined;
		throw error;
	});
	const backend = await client;
	return actor ? backend.withAttribution(actor) : backend.db;
}

export async function shutdownLiveBuildJazzContext(): Promise<void> {
	const active = jazz;
	jazz = undefined;
	client = undefined;
	await active?.close();
}
