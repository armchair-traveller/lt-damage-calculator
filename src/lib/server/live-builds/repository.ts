import type { PublicSession, TransactionScope } from 'jazz-tools';

import {
	app,
	type LiveBuild,
	type LiveBuildEditCapability,
	type LiveBuildEditor,
	type LiveBuildInsert,
	type LiveBuildPresence
} from '#lib/jazz.generated.js';

import { getLiveBuildDb } from './jazz-context.js';

const READ_OPTIONS = { tier: 'remote' as const };
type Transaction = TransactionScope<'serializable'>;

const OWNED_BUILD_COLUMNS = [
	'creator_id', 'publicSlug', 'title', 'revision', 'pinned', 'lastEditedAt', 'expiresAt'
] as const;
export type OwnedBuildSummary = Pick<LiveBuild, (typeof OWNED_BUILD_COLUMNS)[number]>;

export type LiveBuildUpdate = Partial<
	Pick<
		LiveBuildInsert,
		| 'title'
		| 'envelope'
		| 'stateVersion'
		| 'formulaRevision'
		| 'revision'
		| 'editGeneration'
		| 'pinned'
		| 'lastEditedAt'
		| 'expiresAt'
	>
>;

export class JazzLiveBuildRepository {
	constructor(private readonly db: Pick<Transaction, 'one' | 'all'>) {}

	static async open(actor?: PublicSession) {
		return new JazzLiveBuildRepository(await getLiveBuildDb(actor));
	}

	async findBuildBySlug(publicSlug: string): Promise<LiveBuild | null> {
		return this.db.one(app.liveBuilds.where({ publicSlug }), READ_OPTIONS);
	}

	async listBuildsByCreator(creatorId: string): Promise<OwnedBuildSummary[]> {
		return this.db.all(
			app.liveBuilds.where({ creator_id: creatorId }).select(...OWNED_BUILD_COLUMNS),
			READ_OPTIONS
		);
	}

	async findCapability(
		buildId: string,
		generation: number
	): Promise<LiveBuildEditCapability | null> {
		return this.db.one(
			app.liveBuildEditCapabilities.where({ build_id: buildId, generation, revoked: false }),
			READ_OPTIONS
		);
	}

	async listCapabilities(buildId: string): Promise<LiveBuildEditCapability[]> {
		return this.db.all(
			app.liveBuildEditCapabilities.where({ build_id: buildId }),
			READ_OPTIONS
		);
	}

	async findEditor(
		buildId: string,
		userId: string,
		generation: number
	): Promise<Pick<LiveBuildEditor, 'id'> | null> {
		return this.db.one(
			app.liveBuildEditors
				.where({ build_id: buildId, user_id: userId, generation, revoked: false })
				.select('id'),
			READ_OPTIONS
		);
	}

	async listEditors(buildId: string): Promise<LiveBuildEditor[]> {
		return this.db.all(app.liveBuildEditors.where({ build_id: buildId }), READ_OPTIONS);
	}

	async listEditorsForGeneration(
		buildId: string,
		generation: number
	): Promise<LiveBuildEditor[]> {
		return this.db.all(
			app.liveBuildEditors.where({ build_id: buildId, generation }),
			READ_OPTIONS
		);
	}

	async listPresence(buildId: string): Promise<Pick<LiveBuildPresence, 'id'>[]> {
		return this.db.all(app.liveBuildPresence.where({ build_id: buildId }).select('id'), READ_OPTIONS);
	}

	async findStalePresence(
		staleBefore: Date,
		limit: number,
		offset = 0
	): Promise<Pick<LiveBuildPresence, 'id'>[]> {
		return this.db.all(
			app.liveBuildPresence
				.where({ $updatedAt: { lt: staleBefore } })
				.orderBy('$updatedAt', 'asc')
				.orderBy('id', 'asc')
				.limit(limit)
				.offset(offset)
				.select('id'),
			READ_OPTIONS
		);
	}

	async findExpiredBuilds(
		now: Date,
		limit: number,
		offset = 0
	): Promise<Pick<LiveBuild, 'id'>[]> {
		return this.db.all(
			app.liveBuilds
				.where({ pinned: false, expiresAt: { lte: now } })
				.orderBy('expiresAt', 'asc')
				.orderBy('id', 'asc')
				.limit(limit)
				.offset(offset)
				.select('id'),
			READ_OPTIONS
		);
	}
}

// Only a serializable transaction can mutate the shared tables. All reads used to
// authorize an edit or check a quota must run on that same transaction.
export class LiveBuildTransaction extends JazzLiveBuildRepository {
	constructor(private readonly tx: Transaction) {
		super(tx);
	}

	createBuild(input: LiveBuildInsert, secretHash: string): LiveBuild {
		const build = this.tx.insert(app.liveBuilds, input);
		this.tx.insert(app.liveBuildEditCapabilities, {
			build_id: build.id,
			generation: input.editGeneration,
			secretHash,
			revoked: false
		});
		return build;
	}

	grantEditor(
		buildId: string,
		userId: string,
		generation: number,
		existing: LiveBuildEditor | undefined
	): void {
		const redeemedAt = new Date();
		if (existing) {
			this.tx.update(app.liveBuildEditors, existing.id, { revoked: false, redeemedAt });
			return;
		}
		this.tx.insert(app.liveBuildEditors, {
			build_id: buildId,
			user_id: userId,
			generation,
			revoked: false,
			redeemedAt
		});
	}

	updateBuild(buildId: string, update: LiveBuildUpdate): void {
		this.tx.update(app.liveBuilds, buildId, update);
	}

	private async deleteChildren(buildId: string): Promise<void> {
		const [capabilities, editors, presenceRows] = await Promise.all([
			this.listCapabilities(buildId),
			this.listEditors(buildId),
			this.listPresence(buildId)
		]);
		for (const presence of presenceRows) this.tx.delete(app.liveBuildPresence, presence.id);
		for (const editor of editors) this.tx.delete(app.liveBuildEditors, editor.id);
		for (const capability of capabilities) {
			this.tx.delete(app.liveBuildEditCapabilities, capability.id);
		}
	}

	async rotateEditCapability(
		build: LiveBuild,
		generation: number,
		secretHash: string
	): Promise<void> {
		await this.deleteChildren(build.id);
		this.tx.insert(app.liveBuildEditCapabilities, {
			build_id: build.id,
			generation,
			secretHash,
			revoked: false
		});
		this.updateBuild(build.id, { editGeneration: generation });
	}

	async findBuildRetention(id: string): Promise<Pick<LiveBuild, 'pinned' | 'expiresAt'> | null> {
		return this.tx.one(app.liveBuilds.where({ id }).select('pinned', 'expiresAt'), READ_OPTIONS);
	}

	async deleteBuildAndChildren(buildId: string): Promise<void> {
		await this.deleteChildren(buildId);
		this.tx.delete(app.liveBuilds, buildId);
	}

	async deleteStalePresence(presenceId: string, staleBefore: Date): Promise<boolean> {
		const stale = await this.tx.one(
			app.liveBuildPresence.where({ id: presenceId, $updatedAt: { lt: staleBefore } }).select('id'),
			READ_OPTIONS
		);
		if (!stale) return false;
		this.tx.delete(app.liveBuildPresence, presenceId);
		return true;
	}
}

export async function withLiveBuildTransaction<T>(
	actor: PublicSession | undefined,
	callback: (repository: LiveBuildTransaction) => Promise<T>
): Promise<T> {
	const db = await getLiveBuildDb(actor);
	for (let attempt = 0; ; attempt++) {
		try {
			const result = await db.serializableTransaction((tx) => callback(new LiveBuildTransaction(tx)));
			return await result.wait();
		} catch (error) {
			// Retry only a definite rejection. A transport failure can mean the commit succeeded.
			if (
				attempt >= 3 ||
				!(error instanceof Error && 'code' in error) ||
				(error.code !== 'serialization_conflict' && error.code !== 'transaction_conflict')
			) {
				throw error;
			}
		}
	}
}
