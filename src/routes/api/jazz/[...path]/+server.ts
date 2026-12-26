import type { RequestHandler } from './$types';

import { getLiveBuildJazzContext } from '#lib/server/live-builds/jazz-context.js';
import { liveBuildErrorResponse } from '#lib/server/live-builds/request.js';

export const prerender = false;

const handle: RequestHandler = async ({ request, params }) => {
	try {
		const jazz = getLiveBuildJazzContext();
		if (!params.path && request.method === 'GET') {
			return Response.json(
				{ appId: (await jazz.ready()).appId },
				{ headers: { 'cache-control': 'no-store' } }
			);
		}
		return await jazz.handle(request);
	} catch (error) {
		return liveBuildErrorResponse(error, 'jazz-sync');
	}
};

export { handle as GET, handle as POST, handle as DELETE };
