import { describe, expect, it, vi } from 'vitest';

import { createDefaultState } from '#lib/calculator/model.js';
import { createSnapshotEnvelope } from '#lib/calculator/snapshot-codec.js';
import { app } from '#lib/jazz.generated.js';

import { requireLiveBuildActor } from './auth.js';
import * as envelope from './envelope.js';
import * as context from './jazz-context.js';
import { createDeviceRequest, useTestJazz } from './test-jazz.js';
import { LiveBuildError } from './errors.js';
import { JazzLiveBuildRepository } from './repository.js';
import {
	MAX_LIVE_BUILD_EDITORS_PER_GENERATION,
	cleanupExpiredLiveBuilds,
	createLiveBuild,
	deleteLiveBuild,
	getLiveBuild,
	listLiveBuilds,
	patchLiveBuild,
	pinLiveBuild,
	redeemLiveBuildEdit,
	rotateLiveBuildEditLink
} from './service.js';

const ORIGIN = 'https://calculator.example';
useTestJazz();

async function actor() {
	return requireLiveBuildActor(await createDeviceRequest());
}

describe('Jazz-backed live build lifecycle', () => {
	it('allows accountless visitors to publish only owned, non-authoritative presence', async () => {
		const creator = await actor();
		const visitor = await actor();
		const stranger = await actor();
		const snapshot = createSnapshotEnvelope({
			title: 'Presence room',
			state: createDefaultState()
		});
		const first = await createLiveBuild(
			creator,
			{ title: 'Presence room', snapshot },
			ORIGIN
		);
		const second = await createLiveBuild(
			creator,
			{ title: 'Another room', snapshot },
			ORIGIN
		);
		const repository = await JazzLiveBuildRepository.open(creator);
		const firstRow = await repository.findBuildBySlug(first.build.publicSlug);
		const secondRow = await repository.findBuildBySlug(second.build.publicSlug);
		expect(firstRow).not.toBeNull();
		expect(secondRow).not.toBeNull();

		const client = await context.getLiveBuildJazzContext().createClient();
		const visitorDb = await client.forUser(visitor);
		const strangerDb = await client.forUser(stranger);
		await expect(visitorDb.all(app.liveBuildEditCapabilities, { tier: 'remote' })).resolves.toEqual([]);
		await expect(visitorDb.all(app.liveBuildEditors, { tier: 'remote' })).resolves.toEqual([]);
		const presence = await visitorDb
			.insert(app.liveBuildPresence, {
				build_id: firstRow!.id,
				generation: firstRow!.editGeneration,
				user_id: visitor.identity.subject,
				session_id: 'visitor-tab',
				mode: 'view',
				target: null,
				visible: true,
				lastSeenAt: new Date()
			})
			.wait({ tier: 'global' });

		await expect(async () =>
			visitorDb
				.insert(app.liveBuildPresence, {
					build_id: firstRow!.id,
					generation: firstRow!.editGeneration,
					user_id: stranger.identity.subject,
					session_id: 'forged-owner',
					mode: 'view',
					target: null,
					visible: true,
					lastSeenAt: new Date()
				})
				.wait({ tier: 'global' })
		).rejects.toThrow();
		await expect(async () =>
			visitorDb
				.insert(app.liveBuildPresence, {
					build_id: firstRow!.id,
					generation: firstRow!.editGeneration + 1,
					user_id: visitor.identity.subject,
					session_id: 'future-generation',
					mode: 'view',
					target: null,
					visible: true,
					lastSeenAt: new Date()
				})
				.wait({ tier: 'global' })
		).rejects.toThrow();
		await expect(async () =>
			strangerDb
				.update(app.liveBuildPresence, presence.id, { target: 'stat:base:attack:flat' })
				.wait({ tier: 'global' })
		).rejects.toThrow();

		await visitorDb
			.update(app.liveBuildPresence, presence.id, {
				visible: false,
				lastSeenAt: new Date()
			})
			.wait({ tier: 'global' });
		const publicRows = await strangerDb.all(
			app.liveBuildPresence.where({ id: presence.id }),
			{ tier: 'remote' }
		);
		expect(publicRows).toHaveLength(1);

		// An owned heartbeat cannot be moved into a different build or tab.
		await expect(async () =>
			visitorDb
				.update(app.liveBuildPresence, presence.id, {
					build_id: secondRow!.id,
					generation: secondRow!.editGeneration,
					mode: 'edit'
				})
				.wait({ tier: 'global' })
		).rejects.toThrow();
		await expect(async () =>
			visitorDb
				.update(app.liveBuilds, secondRow!.id, { title: 'Forged edit' })
				.wait({ tier: 'global' })
		).rejects.toThrow();
		await expect(
			patchLiveBuild(second.build.publicSlug, visitor, {
				baseRevision: second.build.revision,
				changes: [{ path: '/title', before: second.build.title, after: 'Forged edit' }]
			})
		).rejects.toMatchObject({ status: 403, code: 'forbidden' });

		await visitorDb.delete(app.liveBuildPresence, presence.id).wait({ tier: 'global' });
		await client.close();
		await deleteLiveBuild(first.build.publicSlug, creator);
		await deleteLiveBuild(second.build.publicSlug, creator);
	}, 40_000);

	it('recovers creator-owned builds without exposing editor access or internal fields', async ({ onTestFinished }) => {
		// The alpha.53 API stored this synthetic key's identity as creator_id.
		const deviceKey = `jazz-auth-v1:${Buffer.alloc(32, 21).toString('base64url')}`;
		const creator = await requireLiveBuildActor(await createDeviceRequest({ deviceKey }));
		expect(creator.identity.subject).toBe('ea15ca65-5bc6-5583-aea4-77b71775b10a');
		const editor = await actor();
		const snapshot = createSnapshotEnvelope({
			title: 'Recoverable setup',
			state: createDefaultState()
		});
		const decode = vi.spyOn(envelope, 'decodeStoredEnvelope');
		onTestFinished(() => decode.mockRestore());
		const created = await createLiveBuild(
			creator,
			{ title: 'Recoverable setup', snapshot },
			ORIGIN
		);
		expect(decode).not.toHaveBeenCalled();

		await expect(
			redeemLiveBuildEdit(created.build.publicSlug, editor, {
				editSecret: created.editSecret
			})
		).resolves.toMatchObject({ role: 'editor' });
		await expect(listLiveBuilds(editor)).resolves.toEqual({ builds: [] });

		const restored = await requireLiveBuildActor(await createDeviceRequest({ deviceKey }));
		const repository = await JazzLiveBuildRepository.open(restored);
		const rows = await repository.listBuildsByCreator(restored.identity.subject);
		expect(rows).toHaveLength(1);
		expect(rows[0]).not.toHaveProperty('envelope');
		const recovered = await listLiveBuilds(restored);
		expect(recovered.builds).toHaveLength(1);
		expect(recovered.builds[0]).toMatchObject({
			publicSlug: created.build.publicSlug,
			title: 'Recoverable setup',
			role: 'creator'
		});
		expect(Object.keys(recovered.builds[0]).sort()).toEqual([
			'expiresAt',
			'lastEditedAt',
			'pinned',
			'publicSlug',
			'revision',
			'role',
			'title'
		]);

		const attached = await getLiveBuild(recovered.builds[0].publicSlug, restored);
		expect(attached).toEqual(created.build);
		const attackBefore = attached.snapshot.state.stats.attack[0];
		decode.mockClear();
		const patched = await patchLiveBuild(attached.publicSlug, restored, {
			baseRevision: attached.revision,
			changes: [{ path: '/state/stats/attack/0', before: attackBefore, after: '54321' }]
		});
		expect(patched).toMatchObject({ revision: 2, role: 'creator' });
		expect(patched.snapshot.state.stats.attack[0]).toBe('54321');
		expect(decode).toHaveBeenCalledTimes(1);
		await expect(getLiveBuild(attached.publicSlug, restored)).resolves.toEqual(patched);

		await deleteLiveBuild(created.build.publicSlug, creator);
	}, 40_000);

	it('preserves 120-character local titles and validates renames before normalization', async () => {
		const creator = await actor();
		const title = 'A'.repeat(120);
		const snapshot = createSnapshotEnvelope({ title, state: createDefaultState() });
		await expect(createLiveBuild(creator, { title: title + '!', snapshot }, ORIGIN))
			.rejects.toMatchObject({ status: 400, code: 'bad_request' });
		const { build } = await createLiveBuild(creator, { title, snapshot }, ORIGIN);
		expect(build.title).toBe(title);
		expect(build.snapshot.title).toBe(title);

		const rename = (after: string) => patchLiveBuild(build.publicSlug, creator, {
			baseRevision: build.revision,
			changes: [{ path: '/title', before: title, after }]
		});
		await expect(rename(title + '!')).rejects.toMatchObject({ status: 400, code: 'bad_request' });
		await expect(rename('  ')).rejects.toMatchObject({ status: 400, code: 'bad_request' });
		await expect(rename(` ${title} `)).resolves.toEqual(build);
		const nextTitle = 'B'.repeat(120);
		const renamed = await rename(nextTitle);
		expect(renamed).toMatchObject({ title: nextTitle, revision: 2, snapshot: { title: nextTitle } });
		await expect(getLiveBuild(build.publicSlug, creator)).resolves.toEqual(renamed);
		await deleteLiveBuild(build.publicSlug, creator);
	}, 40_000);

	it('creates, grants, patches, rotates, pins and stops a live build', async () => {
		const creator = await actor();
		const editor = await actor();
		const snapshot = createSnapshotEnvelope({ title: 'Raid setup', state: createDefaultState() });
		const created = await createLiveBuild(creator, { title: 'Raid setup', snapshot }, ORIGIN);

		expect(created.build).toMatchObject({ role: 'creator', editGeneration: 1 });
		await expect(pinLiveBuild(created.build.publicSlug, creator, { pinned: false }))
			.resolves.toMatchObject({ pinned: false, revision: 1 });
		expect(created.links.viewUrl).toContain(`#share=${created.build.publicSlug}`);
		expect((await getLiveBuild(created.build.publicSlug, null)).role).toBe('viewer');

		const redeemed = await redeemLiveBuildEdit(created.build.publicSlug, editor, {
			editSecret: created.editSecret
		});
		expect(redeemed.role).toBe('editor');
		expect(redeemed.build.editGeneration).toBe(1);
		const repository = await JazzLiveBuildRepository.open(creator);
		const storedBuild = await repository.findBuildBySlug(created.build.publicSlug);
		expect(storedBuild).not.toBeNull();
		const grants = await repository.listEditors(storedBuild!.id);
		expect(grants).toHaveLength(1);
		await expect(
			redeemLiveBuildEdit(created.build.publicSlug, editor, { editSecret: 'invalid' })
		).rejects.toMatchObject({ status: 403, code: 'forbidden' });
		await expect(
			redeemLiveBuildEdit(created.build.publicSlug, editor, { editSecret: created.editSecret })
		).resolves.toEqual(redeemed);
		expect(await repository.listEditors(storedBuild!.id)).toEqual(grants);
		expect(await repository.listCapabilities(storedBuild!.id)).toHaveLength(1);
		const backendDb = await context.getLiveBuildDb();
		await backendDb
			.insert(app.liveBuildPresence, {
				build_id: storedBuild!.id,
				generation: storedBuild!.editGeneration,
				user_id: creator.identity.subject,
				session_id: 'before-rotation',
				mode: 'edit',
				target: 'stat:base:attack:flat',
				visible: true,
				lastSeenAt: new Date()
			})
			.wait({ tier: 'global' });

		const before = created.build.snapshot.state.stats.attack[0];
		const patched = await patchLiveBuild(created.build.publicSlug, editor, {
			baseRevision: 1,
			changes: [{ path: '/state/stats/attack/0', before, after: '12345' }]
		});
		expect(patched.revision).toBe(2);
		expect(patched.snapshot.state.stats.attack[0]).toBe('12345');

		await expect(
			patchLiveBuild(created.build.publicSlug, creator, {
				baseRevision: 1,
				changes: [{ path: '/state/stats/attack/0', before, after: '99999' }]
			})
		).rejects.toMatchObject({ status: 409, code: 'conflict' });

		const rotated = await rotateLiveBuildEditLink(created.build.publicSlug, creator, ORIGIN);
		expect(rotated.editSecret).not.toBe(created.editSecret);
		expect(rotated.build).toMatchObject({ editGeneration: 2, revision: 2 });
		await expect(getLiveBuild(created.build.publicSlug, editor)).resolves.toMatchObject({
			role: 'viewer',
			editGeneration: 2
		});
		expect(await repository.listEditors(storedBuild!.id)).toEqual([]);
		const rotatedCapabilities = await repository.listCapabilities(storedBuild!.id);
		expect(rotatedCapabilities).toHaveLength(1);
		expect(rotatedCapabilities[0]).toMatchObject({ generation: 2, revoked: false });
		expect(await repository.listPresence(storedBuild!.id)).toEqual([]);
		await expect(
			patchLiveBuild(created.build.publicSlug, editor, {
				baseRevision: 2,
				changes: [{ path: '/state/stats/attack/0', before: '12345', after: '12346' }]
			})
		).rejects.toMatchObject({ status: 403, code: 'forbidden' });

		const pinned = await pinLiveBuild(created.build.publicSlug, creator, { pinned: true });
		expect(pinned.pinned).toBe(true);
		expect(pinned.expiresAt).toBeNull();

		await backendDb
			.insert(app.liveBuildPresence, {
				build_id: storedBuild!.id,
				generation: 2,
				user_id: creator.identity.subject,
				session_id: 'before-stop',
				mode: 'edit',
				target: null,
				visible: false,
				lastSeenAt: new Date()
			})
			.wait({ tier: 'global' });
		await deleteLiveBuild(created.build.publicSlug, creator);
		expect(await repository.listPresence(storedBuild!.id)).toEqual([]);
		await expect(getLiveBuild(created.build.publicSlug, null)).rejects.toBeInstanceOf(LiveBuildError);
	}, 40_000);

	it('rejects a competing same-field edit with the accepted revision', async ({ onTestFinished }) => {
		const creator = await actor();
		const editor = await actor();
		const title = 'Concurrent edits';
		const snapshot = createSnapshotEnvelope({ title, state: createDefaultState() });
		const { build, editSecret } = await createLiveBuild(creator, { title, snapshot }, ORIGIN);
		await redeemLiveBuildEdit(build.publicSlug, editor, { editSecret });

		// Separate backend clients simulate two serverless instances writing to one core.
		const otherClient = await context.getLiveBuildJazzContext().createClient();
		const getDb = context.getLiveBuildDb;
		const route = vi.spyOn(context, 'getLiveBuildDb').mockImplementation((user) =>
			user === editor ? otherClient.withAttribution(editor) : getDb(user)
		);
		onTestFinished(async () => {
			route.mockRestore();
			await otherClient.close();
		});

		const results = await Promise.allSettled(
			[creator, editor].map((user, i) =>
				patchLiveBuild(build.publicSlug, user, {
					baseRevision: 1,
					changes: [{ path: '/title', before: title, after: `Edit ${i}` }]
				})
			)
		);
		const accepted = results.filter((result) => result.status === 'fulfilled');
		const rejected = results.filter((result) => result.status === 'rejected');
		expect(accepted).toHaveLength(1);
		expect(rejected).toHaveLength(1);
		const stored = await getLiveBuild(build.publicSlug, creator);
		expect(stored.revision).toBe(2);
		expect(stored.title).toBe(accepted[0].value.title);
		expect(rejected[0].reason).toMatchObject({
			status: 409,
			code: 'conflict',
			details: { build: { revision: 2, title: stored.title } }
		});
		await deleteLiveBuild(build.publicSlug, creator);
	}, 40_000);

	it('grants only the final editor slot to concurrent redeemers', async () => {
		const creator = await actor();
		const first = await actor();
		const second = await actor();
		const title = 'Last editor slot';
		const snapshot = createSnapshotEnvelope({ title, state: createDefaultState() });
		const { build, editSecret } = await createLiveBuild(creator, { title, snapshot }, ORIGIN);
		const repository = await JazzLiveBuildRepository.open(creator);
		const row = await repository.findBuildBySlug(build.publicSlug);
		const db = await context.getLiveBuildDb();
		const seed = await db.transaction((tx) => {
			for (let i = 1; i < MAX_LIVE_BUILD_EDITORS_PER_GENERATION; i++) {
				tx.insert(app.liveBuildEditors, {
					build_id: row!.id,
					user_id: `existing-editor-${i}`,
					generation: row!.editGeneration,
					revoked: false,
					redeemedAt: new Date()
				});
			}
		});
		await seed.wait({ tier: 'global' });
		const results = await Promise.allSettled(
			[first, second].map((user) => redeemLiveBuildEdit(build.publicSlug, user, { editSecret }))
		);
		const rejected = results.filter((result) => result.status === 'rejected');
		expect(rejected).toHaveLength(1);
		expect(rejected[0].reason).toMatchObject({ status: 429, code: 'quota_exceeded' });
		const winner = results[0].status === 'fulfilled' ? first : second;
		await expect(redeemLiveBuildEdit(build.publicSlug, winner, { editSecret }))
			.resolves.toMatchObject({ role: 'editor' });
		expect(await repository.listEditors(row!.id)).toHaveLength(MAX_LIVE_BUILD_EDITORS_PER_GENERATION);
		await deleteLiveBuild(build.publicSlug, creator);
	}, 40_000);

	it('cleans up an expired unpinned build', async () => {
		const creator = await actor();
		const snapshot = createSnapshotEnvelope({ title: 'Temporary', state: createDefaultState() });
		const oldNow = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
		const created = await createLiveBuild(creator, { title: 'Temporary', snapshot }, ORIGIN, oldNow);
		const repository = await JazzLiveBuildRepository.open(creator);
		const stored = await repository.findBuildBySlug(created.build.publicSlug);
		const expired = await repository.findExpiredBuilds(new Date(), 50);
		expect(expired).toContainEqual({ id: stored!.id });
		const result = await cleanupExpiredLiveBuilds(new Date());
		expect(result.deleted).toBeGreaterThanOrEqual(1);
		await expect(getLiveBuild(created.build.publicSlug, null)).rejects.toMatchObject({
			status: 404,
			code: 'not_found'
		});
	}, 40_000);

	it('uses system update time for presence retention instead of a client timestamp', async () => {
		const creator = await actor();
		const now = new Date();
		const snapshot = createSnapshotEnvelope({ title: 'Active room', state: createDefaultState() });
		const created = await createLiveBuild(creator, { title: 'Active room', snapshot }, ORIGIN, now);
		const repository = await JazzLiveBuildRepository.open(creator);
		const build = await repository.findBuildBySlug(created.build.publicSlug);
		expect(build).not.toBeNull();
		const backendDb = await context.getLiveBuildDb();
		await backendDb
			.insert(app.liveBuildPresence, {
				build_id: build!.id,
				generation: build!.editGeneration,
				user_id: creator.identity.subject,
				session_id: 'forged-future-heartbeat',
				mode: 'edit',
				target: null,
				visible: true,
				lastSeenAt: new Date('2100-01-01T00:00:00.000Z')
			})
			.wait({ tier: 'global' });

		const recentResult = await cleanupExpiredLiveBuilds(now);
		expect(recentResult.presenceDeleted).toBe(0);
		expect(await repository.findBuildBySlug(created.build.publicSlug)).not.toBeNull();
		expect(await repository.listPresence(build!.id)).toHaveLength(1);

		const afterRetention = new Date(now.getTime() + 25 * 60 * 60 * 1000);
		const staleResult = await cleanupExpiredLiveBuilds(afterRetention);
		expect(staleResult.presenceDeleted).toBeGreaterThanOrEqual(1);
		expect(await repository.findBuildBySlug(created.build.publicSlug)).not.toBeNull();
		expect(await repository.listPresence(build!.id)).toEqual([]);

		await deleteLiveBuild(created.build.publicSlug, creator);
	}, 40_000);

	it('expires an unpinned build relative to its last successful edit', async () => {
		const creator = await actor();
		const snapshot = createSnapshotEnvelope({ title: 'Pinned archive', state: createDefaultState() });
		const lastEditedAt = new Date('2026-01-01T00:00:00.000Z');
		const created = await createLiveBuild(
			creator,
			{ title: 'Pinned archive', snapshot },
			ORIGIN,
			lastEditedAt
		);
		await pinLiveBuild(
			created.build.publicSlug,
			creator,
			{ pinned: true },
			new Date('2026-01-02T00:00:00.000Z')
		);

		const unpinned = await pinLiveBuild(
			created.build.publicSlug,
			creator,
			{ pinned: false },
			new Date('2026-03-01T00:00:00.000Z')
		);
		expect(unpinned.expiresAt).toBe('2026-01-31T00:00:00.000Z');

		await deleteLiveBuild(created.build.publicSlug, creator);
	}, 40_000);
});
