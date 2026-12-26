import { createContext } from 'svelte';
import type { JazzClient, JazzSession } from 'jazz-tools/svelte';
import { JAZZ_BASE_PATH } from './jazz-runtime-config.js';

export type LiveBuildSession = JazzSession<JazzClient>;

export type JazzAuthContext = {
	readonly session: LiveBuildSession | null;
	configured: boolean;
	getSession: () => Promise<LiveBuildSession>;
};

export const [getJazzAuthContext, setJazzAuthContext] = createContext<JazzAuthContext>();

async function localAppId(): Promise<string> {
	// Each local SQLite store assigns its own stable app ID on first use.
	const response = await fetch(JAZZ_BASE_PATH);
	if (!response.ok) throw new Error('Could not connect to the local live-sharing service.');
	const { appId } = await response.json();
	if (typeof appId !== 'string' || !appId) throw new Error('Missing local Jazz app ID.');
	return appId;
}

export async function openLiveBuildSession(
	storage: Pick<Storage, 'getItem' | 'removeItem'>,
	appId: string | undefined
): Promise<LiveBuildSession> {
	// The alpha SDK stored the same 32 bytes without the device key's version prefix.
	// Import them before issuing a request so an existing owner never appears as a viewer.
	const previousKey = storage.getItem('jazz-auth-secret');
	const { createJazzClient } = await import('jazz-tools/svelte');
	const session = await createJazzClient({
		serverUrl: JAZZ_BASE_PATH,
		// Use the same audience for sync and the HTTP API across browser restarts.
		scope: appId ?? await localAppId(),
		initial: previousKey === null ? 'device' : 'signed-out'
	});
	if (previousKey !== null) {
		try {
			await session.restoreDeviceAccount(`jazz-auth-v1:${previousKey}`);
			storage.removeItem('jazz-auth-secret');
		} catch (error) {
			await session.close();
			throw error;
		}
	}
	return session;
}
