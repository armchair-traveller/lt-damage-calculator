import type { Db } from 'jazz-tools';
import type {
	CreateLiveBuildRequest,
	CreateLiveBuildResponse,
	JsonValue,
	ListLiveBuildsResponse,
	LiveBuildApiErrorCode,
	LiveBuildApiErrorResponse,
	LiveBuildContent,
	LiveBuildMetadata,
	LiveBuildPatchChange,
	LiveBuildResource,
	LiveBuildResponse,
	PatchLiveBuildRequest,
	RedeemLiveBuildEditResponse,
	RotateLiveBuildEditLinkResponse
} from './contracts.js';

export class LiveBuildApiError extends Error {
	readonly status: number;
	readonly code: LiveBuildApiErrorCode;
	readonly build?: LiveBuildResource;
	readonly conflictingPaths?: string[];

	constructor(status: number, response: LiveBuildApiErrorResponse) {
		super(response.error.message);
		this.name = 'LiveBuildApiError';
		this.status = status;
		this.code = response.error.code;
		this.build = response.build;
		this.conflictingPaths = response.conflictingPaths;
	}
}

type LiveBuildIdentity = Pick<Db, 'getDeviceAccountProof'>;

function identityProof(db: LiveBuildIdentity): string {
	const proof = db.getDeviceAccountProof();
	if (!proof) throw new Error('This device does not have a writable sharing identity.');
	return proof;
}

async function apiRequest<T>(
	path: string,
	options: RequestInit = {},
	db?: LiveBuildIdentity
): Promise<T> {
	const headers = new Headers(options.headers);
	if (options.body !== undefined) headers.set('content-type', 'application/json');
	if (db) headers.set('authorization', `Bearer ${identityProof(db)}`);

	const response = await fetch(path, { ...options, headers });
	if (response.ok) {
		if (response.status === 204) return undefined as T;
		return (await response.json()) as T;
	}

	let body: unknown;
	try {
		body = await response.json();
	} catch {
		// An upstream error page may be plain text or HTML.
	}
	if (!isRecord(body) || !isRecord(body.error) ||
		typeof body.error.code !== 'string' || typeof body.error.message !== 'string') {
		body = {
			error: {
				code: response.status === 503 ? 'service_unavailable' : 'bad_request',
				message: 'The sharing service returned an unexpected response.'
			}
		};
	}
	throw new LiveBuildApiError(response.status, body as LiveBuildApiErrorResponse);
}

export function fetchLiveBuild(slug: string, db?: LiveBuildIdentity): Promise<LiveBuildResponse> {
	return apiRequest(`/api/live-builds/${encodeURIComponent(slug)}`, {}, db);
}

export function listLiveBuilds(db: LiveBuildIdentity): Promise<ListLiveBuildsResponse> {
	return apiRequest('/api/live-builds', {}, db);
}

export function createLiveBuild(
	db: LiveBuildIdentity,
	request: CreateLiveBuildRequest
): Promise<CreateLiveBuildResponse> {
	return apiRequest('/api/live-builds', {
		method: 'POST',
		body: JSON.stringify(request)
	}, db);
}

export function redeemLiveBuildEdit(
	db: LiveBuildIdentity,
	slug: string,
	editSecret: string
): Promise<RedeemLiveBuildEditResponse> {
	return apiRequest(`/api/live-builds/${encodeURIComponent(slug)}/redeem-edit`, {
		method: 'POST',
		body: JSON.stringify({ editSecret })
	}, db);
}

export function patchLiveBuild(
	db: LiveBuildIdentity,
	slug: string,
	request: PatchLiveBuildRequest
): Promise<LiveBuildResponse> {
	return apiRequest(`/api/live-builds/${encodeURIComponent(slug)}`, {
		method: 'PATCH',
		body: JSON.stringify(request)
	}, db);
}

export function setLiveBuildPinned(
	db: LiveBuildIdentity,
	slug: string,
	pinned: boolean
): Promise<LiveBuildResponse> {
	return apiRequest(`/api/live-builds/${encodeURIComponent(slug)}/pin`, {
		method: 'POST',
		body: JSON.stringify({ pinned })
	}, db);
}

export function rotateLiveBuildEditLink(
	db: LiveBuildIdentity,
	slug: string
): Promise<RotateLiveBuildEditLinkResponse> {
	return apiRequest(`/api/live-builds/${encodeURIComponent(slug)}/rotate-edit-link`, {
		method: 'POST',
		body: '{}'
	}, db);
}

export function stopLiveBuild(db: LiveBuildIdentity, slug: string): Promise<void> {
	return apiRequest(`/api/live-builds/${encodeURIComponent(slug)}`, {
		method: 'DELETE'
	}, db);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function jsonEqual(left: unknown, right: unknown): boolean {
	if (Object.is(left, right)) return true;
	if (typeof left !== typeof right || left === null || right === null) return false;
	if (Array.isArray(left) || Array.isArray(right)) {
		if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
		return left.every((value, index) => jsonEqual(value, right[index]));
	}
	if (!isRecord(left) || !isRecord(right)) return false;
	const leftKeys = Object.keys(left);
	const rightKeys = Object.keys(right);
	return leftKeys.length === rightKeys.length && leftKeys.every(
		(key) => Object.hasOwn(right, key) && jsonEqual(left[key], right[key])
	);
}

function escapeJsonPointerPart(part: string): string {
	return part.replaceAll('~', '~0').replaceAll('/', '~1');
}

function asJsonValue(value: unknown): JsonValue | undefined {
	return value === undefined ? undefined : structuredClone(value) as JsonValue;
}

function collectChanges(
	before: unknown,
	after: unknown,
	path: string,
	changes: LiveBuildPatchChange[]
): void {
	if (jsonEqual(before, after)) return;

	if (Array.isArray(before) && Array.isArray(after) && before.length === after.length) {
		for (let index = 0; index < before.length; index += 1) {
			collectChanges(before[index], after[index], `${path}/${index}`, changes);
		}
		return;
	}

	if (isRecord(before) && isRecord(after)) {
		for (const key of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
			collectChanges(
				before[key],
				after[key],
				`${path}/${escapeJsonPointerPart(key)}`,
				changes
			);
		}
		return;
	}

	changes.push({
		path,
		before: asJsonValue(before),
		after: asJsonValue(after)
	});
}

export function buildLiveBuildChanges(
	before: LiveBuildContent,
	after: LiveBuildContent
): LiveBuildPatchChange[] {
	const changes: LiveBuildPatchChange[] = [];
	collectChanges(before.title, after.title, '/title', changes);
	collectChanges(before.state, after.state, '/state', changes);
	return changes;
}

export function needsLiveRefresh(current: LiveBuildMetadata, reported: LiveBuildMetadata): boolean {
	// The local Jazz cache may trail a successful API write.
	return reported.revision > current.revision ||
		reported.editGeneration > current.editGeneration ||
		(reported.revision === current.revision && reported.editGeneration === current.editGeneration &&
			reported.pinned !== current.pinned);
}

export function sameLiveContent(a: LiveBuildContent, b: LiveBuildContent): boolean {
	return a.title === b.title && jsonEqual(a.state, b.state);
}

// For a PATCH acknowledgement, base is what we sent, not the previous server state.
// Only keystrokes made after dispatch should follow us onto the merged server version.
export function mergeLiveBuildContent(
	base: LiveBuildContent,
	local: LiveBuildContent,
	remote: LiveBuildContent
): { content: LiveBuildContent; conflict: boolean } {
	if (sameLiveContent(base, local)) return { content: remote, conflict: false };
	if (sameLiveContent(base, remote)) return { content: local, conflict: false };

	let conflict = false;
	function merge(before: unknown, ours: unknown, theirs: unknown): unknown {
		if (Object.is(before, ours) || Object.is(ours, theirs)) return theirs;
		if (Object.is(before, theirs)) return ours;
		if (Array.isArray(before) && Array.isArray(ours) && Array.isArray(theirs) &&
			before.length === ours.length && before.length === theirs.length) {
			return before.map((value, index) => merge(value, ours[index], theirs[index]));
		}
		// Normalized calculator records have the same keys on each side.
		if (isRecord(before) && isRecord(ours) && isRecord(theirs)) {
			return Object.fromEntries(Object.keys(before).map((key) => [
				key, merge(before[key], ours[key], theirs[key])
			]));
		}
		conflict = true;
		return ours;
	}

	const content = {
		title: merge(base.title, local.title, remote.title) as string,
		state: merge(base.state, local.state, remote.state) as LiveBuildContent['state']
	};
	return { content, conflict };
}
