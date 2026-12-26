import type { RequestHandler } from './$types';

import { optionalLiveBuildActor, requireLiveBuildActor } from '#lib/server/live-builds/auth.js';
import { LiveBuildError } from '#lib/server/live-builds/errors.js';
import { liveBuildErrorResponse, readJsonBody } from '#lib/server/live-builds/request.js';
import {
	deleteLiveBuild,
	getLiveBuild,
	isValidLiveBuildSlug,
	patchLiveBuild
} from '#lib/server/live-builds/service.js';

export const prerender = false;

function validateSlug(slug: string): void {
	if (!isValidLiveBuildSlug(slug)) {
		throw new LiveBuildError(404, 'not_found', 'Live build not found.');
	}
}

export const GET: RequestHandler = async ({ request, params }) => {
	try {
		validateSlug(params.slug);
		const actor = await optionalLiveBuildActor(request);
		return Response.json(
			{ build: await getLiveBuild(params.slug, actor) },
			{ headers: { 'cache-control': 'private, no-store' } }
		);
	} catch (error) {
		return liveBuildErrorResponse(error, 'get-live-build');
	}
};

export const PATCH: RequestHandler = async ({ request, params }) => {
	try {
		validateSlug(params.slug);
		const actor = await requireLiveBuildActor(request);
		const body = await readJsonBody(request);
		return Response.json(
			{ build: await patchLiveBuild(params.slug, actor, body) },
			{ headers: { 'cache-control': 'no-store' } }
		);
	} catch (error) {
		return liveBuildErrorResponse(error, 'patch-live-build');
	}
};

export const DELETE: RequestHandler = async ({ request, params }) => {
	try {
		validateSlug(params.slug);
		const actor = await requireLiveBuildActor(request);
		await deleteLiveBuild(params.slug, actor);
		return new Response(null, {
			status: 204,
			headers: { 'cache-control': 'no-store' }
		});
	} catch (error) {
		return liveBuildErrorResponse(error, 'delete-live-build');
	}
};
