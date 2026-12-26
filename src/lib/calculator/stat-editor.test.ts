import { expect, it } from 'vitest';
import { neighborId, statMatches, type StatField } from './stat-editor.js';

it('navigates just the visible rows of the current column', () => {
	const field: StatField = { panelId: 'b', key: 'critical', index: 1 };
	expect(neighborId(field, ['strength', 'critical', 'bossAdded'], -1)).toBe('b-strength-percent');
	expect(neighborId(field, ['critical', 'bossAdded'], 1)).toBe('b-bossAdded-percent');
	expect(neighborId(field, ['critical', 'ratio'], 1)).toBeUndefined();
	expect(neighborId({ ...field, index: 0 }, ['critical', 'ratio'], 1)).toBe('b-ratio-flat');
	expect(neighborId(field, ['critical'], -1)).toBeUndefined();
	expect(neighborId(field, ['attack'], 1)).toBeUndefined();
});

it('finds familiar abbreviations, alternate class labels and multi-word stats', () => {
	expect(statMatches('critical', 'Core stats', 'CDMG')).toBe(true);
	expect(statMatches('attack', 'Core stats', 'intensity')).toBe(true);
	expect(statMatches('attack', 'Core stats', 'ATK')).toBe(true);
	expect(statMatches('minimum', 'Core stats', ' min  dmg ')).toBe(true);
	expect(statMatches('bossAdded', 'Enemy damage', 'add boss')).toBe(true);
	expect(statMatches('normalAdded', 'Enemy damage', 'add boss')).toBe(false);
});
