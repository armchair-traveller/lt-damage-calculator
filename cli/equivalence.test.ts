import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	calculateDashboard, calculateEquivalenceTables, createDefaultState, makeUiStats,
	type CalculatorState
} from '../src/lib/calculator/model.ts';
import { verifiedEquivalents } from './equivalence.ts';

function equivalents(state: CalculatorState, perc: number) {
	const { percent } = calculateEquivalenceTables(state, { perc, critical: 0 });
	return verifiedEquivalents(state, perc, percent);
}

test('boss-only amplification reproduces the gain and status has no equivalent', () => {
	const state = createDefaultState();
	state.settings.bossWeight = 1;
	const table = equivalents(state, 1);
	assert.deepEqual(table.bossAmp, ['1.61', 'N/A']);
	assert.deepEqual(table.abnormal, ['-', 'N/A']);
	assert.deepEqual(table.normalAmp, ['-', '-']);
	const statsA = makeUiStats({ bossAmp: [Number(table.bossAmp[0]), 0] });
	const actual = calculateDashboard({ ...state, statsA }).raw.buffedIncreaseA.avg * 100;
	assert.equal(actual.toFixed(2), '1.00');
});

test('leaves accurate site estimates and unavailable markers intact', () => {
	const state = createDefaultState();
	const { critical, criticalIncrease } = calculateEquivalenceTables(state, { perc: 1, critical: 100 });
	const result = verifiedEquivalents(state, criticalIncrease, critical);
	assert.deepEqual(result.attack, critical.attack);
	assert.deepEqual(result.critical, critical.critical);
	assert.deepEqual(result.back, critical.back);
	assert.deepEqual(result.abnormal, critical.abnormal);
});

test('marks impossible gains beyond amp and minimum damage caps', () => {
	const state = createDefaultState();
	state.stats.normalAmp = ['99.9', '0'];
	state.stats.bossAmp = ['101', '0'];
	state.stats.minimum = ['99999', '0'];
	const result = equivalents(state, 1);
	assert.deepEqual(result.normalAmp, ['-', 'N/A']);
	assert.deepEqual(result.bossAmp, ['-', 'N/A']);
	assert.deepEqual(result.minimum, ['-', '-']);
});

test('finds a loss across a cap and rejects removing more than equipped', () => {
	const state = createDefaultState();
	state.settings.bossWeight = 1;
	state.stats.bossAmp = ['110', '0'];
	state.stats.melee = ['2', '0'];
	const result = equivalents(state, -1);
	assert.deepEqual(result.bossAmp, ['-12.00', 'N/A']);
	assert.deepEqual(result.melee, ['-', 'N/A']);
});

test('tiny targets are resolved in stat units, including when a stat is already capped', () => {
	const state = createDefaultState();
	state.settings.bossWeight = 1;
	const result = equivalents(state, 0.001);
	assert.equal(result.bossAdded[0], '129.86');
	state.stats.bossAmp = ['100', '0'];
	assert.equal(equivalents(state, 0.001).bossAmp[0], '-');
});
