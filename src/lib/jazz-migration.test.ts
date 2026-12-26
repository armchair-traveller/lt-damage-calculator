import { schemaHash } from 'jazz-napi';
import { expect, it } from 'vitest';
import alpha from './migrations/legacy/snapshots/20260806T201240-961b8601c3cf.json' with { type: 'json' };
import beta from './migrations/snapshots/20261226T193738-1abaeaaf0c17.json' with { type: 'json' };

it('keeps the alpha.53 storage layout, including enum order, in the first beta snapshot', () => {
	// Recompute both with the same engine. Alpha and beta use different hash formats.
	const hash = (tables: object) => schemaHash(JSON.stringify({ tables }));
	expect(hash(beta)).toBe(hash(alpha));
});
