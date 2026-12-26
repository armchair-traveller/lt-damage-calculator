import { timingSafeEqual } from 'node:crypto';
import { CRON_SECRET } from '$app/env/private';

import type { RequestHandler } from './$types';

import { LiveBuildError } from '#lib/server/live-builds/errors.js';
import { liveBuildErrorResponse } from '#lib/server/live-builds/request.js';
import { cleanupExpiredLiveBuilds } from '#lib/server/live-builds/service.js';

export const prerender = false;

function secureEqual(left: string, right: string): boolean {
	const leftBytes = Buffer.from(left, 'utf8');
	const rightBytes = Buffer.from(right, 'utf8');
	return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function authorizeCron(request: Request): void {
	const secret = CRON_SECRET;
	const authorization = request.headers.get('authorization') ?? '';
	if (!secret || !secureEqual(authorization, `Bearer ${secret}`)) {
		throw new LiveBuildError(401, 'unauthorized', 'Unauthorized.');
	}
}

export const GET: RequestHandler = async ({ request }) => {
	try {
		authorizeCron(request);
		const result = await cleanupExpiredLiveBuilds();
		const counts = {
			examined: result.examined,
			deleted: result.deleted,
			failed: result.failed,
			presenceExamined: result.presenceExamined,
			presenceDeleted: result.presenceDeleted,
			presenceFailed: result.presenceFailed
		};
		if (result.failed > 0 || result.presenceFailed > 0) {
			console.warn('[live-builds] Cleanup completed with row failures.', counts);
		} else {
			console.info('[live-builds] Cleanup completed.', counts);
		}
		return Response.json(result, {
			headers: { 'cache-control': 'no-store' }
		});
	} catch (error) {
		return liveBuildErrorResponse(error, 'cleanup-live-builds');
	}
};
