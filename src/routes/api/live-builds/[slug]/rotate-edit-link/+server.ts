import type { RequestHandler } from './$types';

import { requireLiveBuildActor } from '#lib/server/live-builds/auth.js';
import { LiveBuildError } from '#lib/server/live-builds/errors.js';
import { liveBuildErrorResponse } from '#lib/server/live-builds/request.js';
import { isValidLiveBuildSlug, rotateLiveBuildEditLink } from '#lib/server/live-builds/service.js';

export const prerender = false;

export const POST: RequestHandler = async ({ request, params, url }) => {
	try {
		if (!isValidLiveBuildSlug(params.slug)) {
			throw new LiveBuildError(404, 'not_found', 'Live build not found.');
		}
		const actor = await requireLiveBuildActor(request);
		return Response.json(await rotateLiveBuildEditLink(params.slug, actor, url.origin), {
			headers: { 'cache-control': 'no-store' }
		});
	} catch (error) {
		return liveBuildErrorResponse(error, 'rotate-live-build-edit-link');
	}
};
