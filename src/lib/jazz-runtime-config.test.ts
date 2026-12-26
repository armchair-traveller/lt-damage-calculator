import { RecoveryPhrase } from 'jazz-tools/passphrase';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openLiveBuildSession } from './jazz-auth-context.js';

const { createJazzClient, restoreDeviceAccount, close } = vi.hoisted(() => ({
	createJazzClient: vi.fn(),
	restoreDeviceAccount: vi.fn(),
	close: vi.fn()
}));

vi.mock('jazz-tools/svelte', () => ({ createJazzClient }));

describe('Live sharing device account', () => {
	const storage = { getItem: vi.fn(), removeItem: vi.fn() };

	beforeEach(() => {
		vi.resetAllMocks();
		createJazzClient.mockResolvedValue({ restoreDeviceAccount, close });
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('uses the local SQLite store’s app ID for development', async () => {
		const request = vi.fn(async () => Response.json({ appId: 'local-jazz' }));
		vi.stubGlobal('fetch', request);
		storage.getItem.mockReturnValue(null);
		await openLiveBuildSession(storage, undefined);
		expect(request).toHaveBeenCalledWith('/api/jazz');
		expect(createJazzClient).toHaveBeenCalledWith({
			serverUrl: '/api/jazz',
			scope: 'local-jazz',
			initial: 'device'
		});
	});

	it('opens a device account through the app backend on a fresh browser', async () => {
		storage.getItem.mockReturnValue(null);
		await openLiveBuildSession(storage, 'test-app');
		expect(createJazzClient).toHaveBeenCalledWith({
			serverUrl: '/api/jazz',
			scope: 'test-app',
			initial: 'device'
		});
		expect(restoreDeviceAccount).not.toHaveBeenCalled();
		expect(storage.removeItem).not.toHaveBeenCalled();
	});

	it('imports the alpha signing key and preserves the original 24-word recovery phrase', async () => {
		const bytes = new Uint8Array(32).fill(21);
		storage.getItem.mockReturnValue(Buffer.from(bytes).toString('base64url'));
		await openLiveBuildSession(storage, 'test-app');
		expect(storage.getItem).toHaveBeenCalledWith('jazz-auth-secret');
		expect(createJazzClient).toHaveBeenCalledWith({
			serverUrl: '/api/jazz',
			scope: 'test-app',
			initial: 'signed-out'
		});
		const phrase = RecoveryPhrase.fromBytes(bytes);
		expect(restoreDeviceAccount).toHaveBeenCalledWith(RecoveryPhrase.toSecret(phrase));
		expect(storage.removeItem).toHaveBeenCalledWith('jazz-auth-secret');
		expect(close).not.toHaveBeenCalled();
	});

	it('keeps an existing key for retry when the backend is unreachable during import', async () => {
		storage.getItem.mockReturnValue(Buffer.alloc(32, 21).toString('base64url'));
		restoreDeviceAccount.mockRejectedValue(new Error('offline'));
		await expect(openLiveBuildSession(storage, 'test-app')).rejects.toThrow('offline');
		expect(storage.removeItem).not.toHaveBeenCalled();
		expect(close).toHaveBeenCalledOnce();
	});
});
