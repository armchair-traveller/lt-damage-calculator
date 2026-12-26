import { schema as s } from 'jazz-tools';

export const schema = s.defineSchema({
	liveBuilds: s
		.table({
			publicSlug: s.string(),
			title: s.string(),
			creator_id: s.string(),
			envelope: s.bytes(),
			stateVersion: s.int(),
			formulaRevision: s.string(),
			revision: s.int(),
			editGeneration: s.int(),
			pinned: s.boolean(),
			lastEditedAt: s.timestamp(),
			expiresAt: s.timestamp().optional()
		})
		.indexOnly(['publicSlug', 'creator_id', 'expiresAt', 'pinned']),
	liveBuildEditCapabilities: s
		.table(
			{
				build_id: s.uuid(),
				generation: s.int(),
				secretHash: s.string(),
				revoked: s.boolean()
			},
			{ build: s.rel('liveBuilds', 'build_id') }
		)
		.indexOnly(['build_id', 'generation', 'revoked']),
	liveBuildEditors: s
		.table(
			{
				build_id: s.uuid(),
				user_id: s.string(),
				generation: s.int(),
				revoked: s.boolean(),
				redeemedAt: s.timestamp()
			},
			{ build: s.rel('liveBuilds', 'build_id') }
		)
		.indexOnly(['build_id', 'user_id', 'generation', 'revoked']),
	liveBuildPresence: s
		.table(
			{
				build_id: s.uuid(),
				generation: s.int(),
				user_id: s.string(),
				session_id: s.string(),
				// Alpha sorted enum variants on disk. Beta assigns values in declaration order.
				mode: s.enum('edit', 'view'),
				target: s.string().optional(),
				visible: s.boolean(),
				lastSeenAt: s.timestamp()
			},
			{ build: s.rel('liveBuilds', 'build_id') }
		)
		.indexOnly(['build_id', 'generation', 'user_id', 'session_id', 'lastSeenAt'])
});

const { definePermissions, exists, session, allOf } = schema;

// The device subject is stable across the account migration and matches existing user_id values.
const ownsPresence = { $createdBy: session.user, user_id: session.identity.subject };
const ownsCurrentPresence = (buildId: s.Uuid, generation: s.Value<'int'>) =>
	allOf(ownsPresence, exists.liveBuilds({ id: buildId, editGeneration: generation }));

// Public payloads are unlisted. Capabilities, editor grants and all durable mutations
// stay behind the API, which checks quotas, expiry and edit-link rotation.
export const permissions = definePermissions({
	liveBuilds: {
		read: true,
		readHistory: false,
		insert: false,
		update: false,
		delete: false
	},
	liveBuildEditCapabilities: { read: false, insert: false, update: false, delete: false },
	liveBuildEditors: { read: false, insert: false, update: false, delete: false },
	liveBuildPresence: {
		read: true,
		readHistory: false,
		insert: (row) => ownsCurrentPresence(row.build_id, row.generation),
		updateIf: (row) => ownsCurrentPresence(row.build_id, row.generation),
		updateTo: (row, old) =>
			allOf(ownsCurrentPresence(row.build_id, row.generation), {
				build_id: old.build_id,
				generation: old.generation,
				session_id: old.session_id
			}),
		delete: ownsPresence
	}
});
