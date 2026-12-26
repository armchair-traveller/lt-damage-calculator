import type { PublicSession } from 'jazz-tools/backend';

import { LIVE_BUILD_TTL_DAYS } from '#lib/live-builds/contracts.js';
import type {
	CreateLiveBuildRequest,
	CreateLiveBuildResponse,
	JsonValue,
	ListLiveBuildsResponse,
	LiveBuildLinks,
	LiveBuildListItem,
	LiveBuildResource,
	PatchLiveBuildRequest,
	RedeemLiveBuildEditResponse,
	RotateLiveBuildEditLinkResponse
} from '#lib/live-builds/contracts.js';
import type { LiveBuild } from '#lib/jazz.generated.js';

import { createEditSecret, createPublicSlug, editSecretMatches, hashEditSecret } from './crypto.js';
import { decodeStoredEnvelope, encodeStoredEnvelope, normalizeLiveBuildTitle, normalizeSnapshotEnvelope } from './envelope.js';
import { LiveBuildError, badRequest } from './errors.js';
import { applyLiveBuildChanges, parsePatchChanges } from './json-patch.js';
import { JazzLiveBuildRepository, type OwnedBuildSummary, withLiveBuildTransaction } from './repository.js';

export const MAX_ACTIVE_LIVE_BUILDS = 20;
export const MAX_PINNED_LIVE_BUILDS = 5;
export const MAX_LIVE_BUILD_EDITORS_PER_GENERATION = 32;
export const LIVE_BUILD_PRESENCE_RETENTION_HOURS = 24;
export const CLEANUP_BATCH_SIZE = 50;
export const CLEANUP_RUNTIME_BUDGET_MS = 8_000;

export type CleanupExpiredLiveBuildsOptions = {
	runtimeBudgetMs?: number;
	clock?: () => number;
};

export type CleanupExpiredLiveBuildsResult = {
	examined: number;
	deleted: number;
	failed: number;
	presenceExamined: number;
	presenceDeleted: number;
	presenceFailed: number;
};

type LiveBuildRole = LiveBuildResource['role'];

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function expirationFrom(now: Date): Date {
	return new Date(now.getTime() + LIVE_BUILD_TTL_DAYS * 24 * 60 * 60 * 1000);
}

function isExpired(build: Pick<LiveBuild, 'pinned' | 'expiresAt'>, now = new Date()): boolean {
	return !build.pinned && build.expiresAt !== null && build.expiresAt.getTime() <= now.getTime();
}

function assertAvailable(build: LiveBuild, now = new Date()): void {
	if (isExpired(build, now)) {
		throw new LiveBuildError(410, 'expired', 'This live build has expired. Fork it from a local copy if one is available.');
	}
}

function links(origin: string, publicSlug: string, editSecret?: string): LiveBuildLinks {
	const base = `${origin.replace(/\/$/, '')}/`;
	return {
		viewUrl: `${base}#share=${encodeURIComponent(publicSlug)}`,
		...(editSecret
			? { editUrl: `${base}#share=${encodeURIComponent(publicSlug)}&edit=${encodeURIComponent(editSecret)}` }
			: {})
	};
}

function parseCreateRequest(input: unknown): CreateLiveBuildRequest {
	if (!isRecord(input)) badRequest('The request body must be an object.');
	const title = normalizeLiveBuildTitle(input.title);
	const snapshot = normalizeSnapshotEnvelope(input.snapshot, { title });
	return { title, snapshot };
}

function parsePatchRequest(input: unknown): PatchLiveBuildRequest {
	if (!isRecord(input) || !Number.isSafeInteger(input.baseRevision) || Number(input.baseRevision) < 1) {
		badRequest('baseRevision must be a positive integer.');
	}
	const changes = parsePatchChanges(input.changes);
	// Validate before the snapshot codec can truncate a title or replace an empty one.
	const rename = changes.find((change) => change.path === '/title');
	if (rename) rename.after = normalizeLiveBuildTitle(rename.after);
	return { baseRevision: Number(input.baseRevision), changes };
}

function buildWithUpdate(build: LiveBuild, update: Partial<LiveBuild>): LiveBuild {
	return { ...build, ...update };
}

function listItem(build: OwnedBuildSummary, role: LiveBuildRole): LiveBuildListItem {
	return {
		publicSlug: build.publicSlug,
		title: build.title,
		revision: build.revision,
		pinned: build.pinned,
		lastEditedAt: build.lastEditedAt.toISOString(),
		expiresAt: build.expiresAt?.toISOString() ?? null,
		role
	};
}

function resource(
	build: LiveBuild,
	role: LiveBuildRole,
	snapshot = decodeStoredEnvelope(build.envelope)
): LiveBuildResource {
	return {
		...listItem(build, role),
		snapshot,
		editGeneration: build.editGeneration,
		stateVersion: build.stateVersion,
		formulaRevision: build.formulaRevision
	};
}

async function uniquePublicSlug(repository: JazzLiveBuildRepository): Promise<string> {
	for (let attempt = 0; attempt < 5; attempt += 1) {
		const slug = createPublicSlug();
		if (!(await repository.findBuildBySlug(slug))) return slug;
	}
	throw new LiveBuildError(503, 'service_unavailable', 'Could not allocate a share link. Please retry.');
}

async function roleFor(
	repository: JazzLiveBuildRepository,
	build: LiveBuild,
	actorId: string | null
): Promise<LiveBuildRole> {
	if (!actorId) return 'viewer';
	if (build.creator_id === actorId) return 'creator';
	const editor = await repository.findEditor(build.id, actorId, build.editGeneration);
	return editor ? 'editor' : 'viewer';
}

async function requireBuild(repository: JazzLiveBuildRepository, slug: string): Promise<LiveBuild> {
	const build = await repository.findBuildBySlug(slug);
	if (!build) throw new LiveBuildError(404, 'not_found', 'Live build not found.');
	return build;
}

async function requireEditorRole(
	repository: JazzLiveBuildRepository,
	build: LiveBuild,
	actorId: string
): Promise<'editor' | 'creator'> {
	const role = await roleFor(repository, build, actorId);
	if (role === 'viewer') {
		throw new LiveBuildError(403, 'forbidden', 'This device does not have edit access.');
	}
	return role;
}

function requireCreator(build: LiveBuild, actorId: string): void {
	if (build.creator_id !== actorId) {
		throw new LiveBuildError(403, 'forbidden', 'Only the creator can manage this live build.');
	}
}

export async function createLiveBuild(
	actor: PublicSession,
	input: unknown,
	origin: string,
	now = new Date()
): Promise<CreateLiveBuildResponse> {
	const request = parseCreateRequest(input);
	const actorId = actor.identity.subject;
	const envelope = encodeStoredEnvelope(request.snapshot);
	return withLiveBuildTransaction(actor, async (repository) => {
		const [ownedBuilds, publicSlug] = await Promise.all([
			repository.listBuildsByCreator(actorId),
			uniquePublicSlug(repository)
		]);
		const activeBuilds = ownedBuilds.filter((build) => !isExpired(build, now));
		if (activeBuilds.length >= MAX_ACTIVE_LIVE_BUILDS) {
			throw new LiveBuildError(
				429,
				'quota_exceeded',
				`This device already has ${MAX_ACTIVE_LIVE_BUILDS} active live builds.`
			);
		}

		const editSecret = createEditSecret();
		const build = repository.createBuild(
			{
				publicSlug,
				title: request.title,
				creator_id: actorId,
				envelope,
				stateVersion: request.snapshot.stateVersion,
				formulaRevision: request.snapshot.formulaRevision,
				revision: 1,
				editGeneration: 1,
				pinned: false,
				lastEditedAt: now,
				expiresAt: expirationFrom(now)
			},
			hashEditSecret(editSecret)
		);

		return {
			build: resource(build, 'creator', request.snapshot),
			links: links(origin, publicSlug, editSecret) as Required<LiveBuildLinks>,
			editSecret
		};
	});
}

export async function listLiveBuilds(
	actor: PublicSession,
	now = new Date()
): Promise<ListLiveBuildsResponse> {
	const actorId = actor.identity.subject;
	const repository = await JazzLiveBuildRepository.open(actor);
	const ownedBuilds = await repository.listBuildsByCreator(actorId);
	const activeOwnedBuilds = ownedBuilds.filter(
		(build) => build.creator_id === actorId && !isExpired(build, now)
	);
	activeOwnedBuilds.sort(
		(left, right) =>
			right.lastEditedAt.getTime() - left.lastEditedAt.getTime() ||
			left.publicSlug.localeCompare(right.publicSlug)
	);
	return { builds: activeOwnedBuilds.map((build) => listItem(build, 'creator')) };
}

export async function getLiveBuild(slug: string, actor: PublicSession | null): Promise<LiveBuildResource> {
	const actorId = actor?.identity.subject ?? null;
	const repository = await JazzLiveBuildRepository.open(actor ?? undefined);
	const build = await requireBuild(repository, slug);
	assertAvailable(build);
	return resource(build, await roleFor(repository, build, actorId));
}

export async function redeemLiveBuildEdit(
	slug: string,
	actor: PublicSession,
	input: unknown
): Promise<RedeemLiveBuildEditResponse> {
	if (!isRecord(input) || typeof input.editSecret !== 'string') {
		badRequest('editSecret is required.');
	}
	const editSecret = input.editSecret;
	return withLiveBuildTransaction(actor, async (repository) => {
		const actorId = actor.identity.subject;
		const build = await requireBuild(repository, slug);
		assertAvailable(build);
		const creator = build.creator_id === actorId;
		const [capability, editors] = await Promise.all([
			repository.findCapability(build.id, build.editGeneration),
			creator ? [] : repository.listEditorsForGeneration(build.id, build.editGeneration)
		]);
		if (!capability || !editSecretMatches(editSecret, capability.secretHash)) {
			throw new LiveBuildError(403, 'forbidden', 'This edit link is invalid or has been replaced.');
		}
		if (!creator) {
			const existing = editors.find((editor) => editor.user_id === actorId);
			if (!existing || existing.revoked) {
				const activeCount = editors.filter((editor) => !editor.revoked).length;
				if (activeCount >= MAX_LIVE_BUILD_EDITORS_PER_GENERATION) {
					throw new LiveBuildError(
						429,
						'quota_exceeded',
						`This live build already has ${MAX_LIVE_BUILD_EDITORS_PER_GENERATION} editors for its current edit link.`
					);
				}
				repository.grantEditor(build.id, actorId, build.editGeneration, existing);
			}
		}
		const role = creator ? 'creator' : 'editor';
		return { build: resource(build, role), role };
	});
}

export async function patchLiveBuild(
	slug: string,
	actor: PublicSession,
	input: unknown,
	now = new Date()
): Promise<LiveBuildResource> {
	const request = parsePatchRequest(input);
	return withLiveBuildTransaction(actor, async (repository) => {
		const actorId = actor.identity.subject;
		const build = await requireBuild(repository, slug);
		assertAvailable(build, now);
		const role = await requireEditorRole(repository, build, actorId);
		const currentResource = resource(build, role);
		if (request.baseRevision > build.revision) {
			throw new LiveBuildError(409, 'conflict', 'The shared build revision is out of date.', {
				build: currentResource
			});
		}

		const currentEnvelope = currentResource.snapshot;
		const patch = applyLiveBuildChanges(
			currentEnvelope as unknown as JsonValue,
			request.changes
		);
		if (patch.conflictingPaths.length > 0) {
			throw new LiveBuildError(409, 'conflict', 'Some fields changed on another device.', {
				build: currentResource,
				conflictingPaths: patch.conflictingPaths
			});
		}
		if (!patch.changed) return currentResource;

		const nextEnvelope = normalizeSnapshotEnvelope(patch.next, { preserveCreatedAt: true });
		const update = {
			title: nextEnvelope.title,
			envelope: encodeStoredEnvelope(nextEnvelope),
			stateVersion: nextEnvelope.stateVersion,
			formulaRevision: nextEnvelope.formulaRevision,
			revision: build.revision + 1,
			lastEditedAt: now,
			expiresAt: build.pinned ? null : expirationFrom(now)
		};
		repository.updateBuild(build.id, update);
		return resource(buildWithUpdate(build, update), role, nextEnvelope);
	});
}

export async function pinLiveBuild(
	slug: string,
	actor: PublicSession,
	input: unknown,
	now = new Date()
): Promise<LiveBuildResource> {
	if (!isRecord(input) || typeof input.pinned !== 'boolean') badRequest('pinned must be a boolean.');
	const pinned = input.pinned;
	return withLiveBuildTransaction(actor, async (repository) => {
		const actorId = actor.identity.subject;
		const build = await requireBuild(repository, slug);
		assertAvailable(build, now);
		requireCreator(build, actorId);
		if (build.pinned === pinned) return resource(build, 'creator');

		if (pinned) {
			const ownedBuilds = await repository.listBuildsByCreator(actorId);
			const pinnedCount = ownedBuilds.filter((owned) => owned.pinned && !isExpired(owned, now)).length;
			if (pinnedCount >= MAX_PINNED_LIVE_BUILDS) {
				throw new LiveBuildError(
					429,
					'quota_exceeded',
					`This device already has ${MAX_PINNED_LIVE_BUILDS} pinned live builds.`
				);
			}
		}

		const expiresAt = pinned ? null : expirationFrom(build.lastEditedAt);
		repository.updateBuild(build.id, { pinned, expiresAt });
		return resource(buildWithUpdate(build, { pinned, expiresAt }), 'creator');
	});
}

export async function rotateLiveBuildEditLink(
	slug: string,
	actor: PublicSession,
	origin: string,
	now = new Date()
): Promise<RotateLiveBuildEditLinkResponse> {
	return withLiveBuildTransaction(actor, async (repository) => {
		const actorId = actor.identity.subject;
		const build = await requireBuild(repository, slug);
		assertAvailable(build, now);
		requireCreator(build, actorId);
		const editSecret = createEditSecret();
		const editGeneration = build.editGeneration + 1;
		await repository.rotateEditCapability(build, editGeneration, hashEditSecret(editSecret));
		const nextBuild = buildWithUpdate(build, { editGeneration });
		return {
			build: resource(nextBuild, 'creator'),
			links: links(origin, slug, editSecret) as Required<LiveBuildLinks>,
			editSecret
		};
	});
}

export async function deleteLiveBuild(slug: string, actor: PublicSession): Promise<void> {
	await withLiveBuildTransaction(actor, async (repository) => {
		const actorId = actor.identity.subject;
		const build = await requireBuild(repository, slug);
		requireCreator(build, actorId);
		await repository.deleteBuildAndChildren(build.id);
	});
}

export async function cleanupExpiredLiveBuilds(
	now = new Date(),
	limit = CLEANUP_BATCH_SIZE,
	options: CleanupExpiredLiveBuildsOptions = {}
): Promise<CleanupExpiredLiveBuildsResult> {
	const repository = await JazzLiveBuildRepository.open();
	const requestedBatchSize = Number.isFinite(limit) ? Math.trunc(limit) : CLEANUP_BATCH_SIZE;
	const batchSize = Math.min(Math.max(requestedBatchSize, 1), CLEANUP_BATCH_SIZE);
	const requestedBudget = options.runtimeBudgetMs ?? CLEANUP_RUNTIME_BUDGET_MS;
	const runtimeBudgetMs = Number.isFinite(requestedBudget)
		? Math.max(1, Math.trunc(requestedBudget))
		: CLEANUP_RUNTIME_BUDGET_MS;
	const clock = options.clock ?? Date.now;
	const startedAt = clock();
	const withinBudget = () => clock() - startedAt < runtimeBudgetMs;
	const failedIds = new Set<string>();
	let examined = 0;
	let deleted = 0;
	let failed = 0;
	let presenceExamined = 0;
	let presenceDeleted = 0;
	let presenceFailed = 0;

	while (withinBudget()) {
		const candidates = await repository.findExpiredBuilds(now, batchSize, failedIds.size);
		if (candidates.length === 0) break;

		let completedBatch = true;
		for (const candidate of candidates) {
			if (!withinBudget()) {
				completedBatch = false;
				break;
			}
			examined += 1;
			try {
				const wasDeleted = await withLiveBuildTransaction(undefined, async (tx) => {
					const current = await tx.findBuildRetention(candidate.id);
					if (!current || !isExpired(current, now)) return false;
					await tx.deleteBuildAndChildren(candidate.id);
					return true;
				});
				if (wasDeleted) deleted += 1;
			} catch {
				failedIds.add(candidate.id);
				failed += 1;
			}
		}

		if (!completedBatch || candidates.length < batchSize) break;
	}

	const staleBefore = new Date(
		now.getTime() - LIVE_BUILD_PRESENCE_RETENTION_HOURS * 60 * 60 * 1000
	);
	const failedPresenceIds = new Set<string>();
	while (withinBudget()) {
		const candidates = await repository.findStalePresence(
			staleBefore,
			batchSize,
			failedPresenceIds.size
		);
		if (candidates.length === 0) break;

		let completedBatch = true;
		for (const candidate of candidates) {
			if (!withinBudget()) {
				completedBatch = false;
				break;
			}
			presenceExamined += 1;
			try {
				const wasDeleted = await withLiveBuildTransaction(undefined, (tx) =>
					tx.deleteStalePresence(candidate.id, staleBefore)
				);
				if (wasDeleted) presenceDeleted += 1;
			} catch {
				failedPresenceIds.add(candidate.id);
				presenceFailed += 1;
			}
		}

		if (!completedBatch || candidates.length < batchSize) break;
	}

	return {
		examined,
		deleted,
		failed,
		presenceExamined,
		presenceDeleted,
		presenceFailed
	};
}

export function isValidLiveBuildSlug(slug: string): boolean {
	return /^[A-Za-z0-9_-]{32}$/.test(slug);
}
