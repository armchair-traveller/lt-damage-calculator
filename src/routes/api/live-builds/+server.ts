import type { RequestHandler } from './$types';

import { requireLiveBuildActor } from '#lib/server/live-builds/auth.js';
import { liveBuildErrorResponse, readJsonBody } from '#lib/server/live-builds/request.js';
import { createLiveBuild, listLiveBuilds } from '#lib/server/live-builds/service.js';

export const prerender = false;

export const GET: RequestHandler = async ({ request }) => {
	try {
		const actor = await requireLiveBuildActor(request);
		return Response.json(await listLiveBuilds(actor), {
			headers: { 'cache-control': 'private, no-store' }
		});
	} catch (error) {
		return liveBuildErrorResponse(error, 'list-live-builds');
	}
};

export const POST: RequestHandler = async ({ request, url }) => {
	try {
		const actor = await requireLiveBuildActor(request);
		const body = await readJsonBody(request);
		return Response.json(await createLiveBuild(actor, body, url.origin), {
			status: 201,
			headers: { 'cache-control': 'no-store' }
		});
	} catch (error) {
		return liveBuildErrorResponse(error, 'create-live-build');
	}
};
