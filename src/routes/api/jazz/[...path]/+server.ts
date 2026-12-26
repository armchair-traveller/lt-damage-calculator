import type { RequestHandler } from './$types';

import { getLiveBuildJazzContext } from '#lib/server/live-builds/jazz-context.js';
import { liveBuildErrorResponse } from '#lib/server/live-builds/request.js';

export const prerender = false;

function handler(method: 'GET' | 'POST' | 'DELETE'): RequestHandler {
	return async ({ request, params }) => {
		try {
			const jazz = getLiveBuildJazzContext();
			if (!params.path && method === 'GET') {
				return Response.json(
					{ appId: (await jazz.ready()).appId },
					{ headers: { 'cache-control': 'no-store' } }
				);
			}
			// Jazz's next() Fetch handlers enable native Vercel WebSocket upgrades and
			// reconnect before the function deadline. Other hosts use HTTP streams.
			return await jazz.next()[method](request);
		} catch (error) {
			return liveBuildErrorResponse(error, 'jazz-sync');
		}
	};
}

export const GET = handler('GET');
export const POST = handler('POST');
export const DELETE = handler('DELETE');
