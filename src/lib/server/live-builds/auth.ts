import { isRequestAuthenticationError, type PublicSession } from 'jazz-tools/backend';

import { LiveBuildError } from './errors.js';
import { getLiveBuildJazzContext } from './jazz-context.js';

export async function requireLiveBuildActor(request: Request): Promise<PublicSession> {
	if (!request.headers.has('authorization')) {
		throw new LiveBuildError(401, 'unauthorized', 'An identity proof is required.');
	}

	try {
		const session = await getLiveBuildJazzContext().sessionFor(request, { deviceAccounts: true });
		if (session?.authMode === 'device-account') return session;
	} catch (error) {
		if (!isRequestAuthenticationError(error)) throw error;
	}
	throw new LiveBuildError(401, 'unauthorized', 'The identity proof is invalid or expired.');
}

export async function optionalLiveBuildActor(request: Request): Promise<PublicSession | null> {
	return request.headers.has('authorization') ? requireLiveBuildActor(request) : null;
}
