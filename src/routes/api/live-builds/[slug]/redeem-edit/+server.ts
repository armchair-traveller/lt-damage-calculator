import type { RequestHandler } from './$types';

import { requireLiveBuildActor } from '#lib/server/live-builds/auth.js';
import { LiveBuildError } from '#lib/server/live-builds/errors.js';
import { liveBuildErrorResponse, readJsonBody } from '#lib/server/live-builds/request.js';
import { isValidLiveBuildSlug, redeemLiveBuildEdit } from '#lib/server/live-builds/service.js';

export const prerender = false;

export const POST: RequestHandler = async ({ request, params }) => {
	try {
		if (!isValidLiveBuildSlug(params.slug)) {
			throw new LiveBuildError(404, 'not_found', 'Live build not found.');
		}
		const actor = await requireLiveBuildActor(request);
		const body = await readJsonBody(request);
		return Response.json(await redeemLiveBuildEdit(params.slug, actor, body), {
			headers: { 'cache-control': 'no-store' }
		});
	} catch (error) {
		return liveBuildErrorResponse(error, 'redeem-live-build-edit');
	}
};
