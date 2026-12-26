import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	calculateDashboard, calculateEquivalenceTables, createDefaultState, makeUiStats,
	type CalculatorState
} from '../src/lib/calculator/model.ts';
import { emptyLoadout, equivalence, runComparison } from './commands.ts';
import { configure } from './context.ts';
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

test('Nova status and flat CDMG agree in both directions, including losses and mixed bonuses', () => {
	const current = emptyLoadout();
	current.state = configure(current.state, { class: 'Terror Knight' });
	const build = { name: 'TK', current, history: [] };
	assert.equal(equivalence(build, { cdmg: 1 }).equivalents.abnormal[0], '6.00');
	assert.equal(equivalence(build, { delta: { status: -60 } }).equivalents.critical[0], '-10.00');
	assert.equal(equivalence(build, { cdmg: -20 }).equivalents.abnormal[0], '-');
	assert.throws(() => equivalence(build, { delta: { status: -100 } }), /abnormal/);
	const delta = { status: 60, cdmg: 5, atk: '3%' };
	const result = equivalence(build, { delta });
	const comparison = runComparison(build, { options: { mixed: delta } });
	assert.equal(comparison.ranking[0].gainPct.avg, Number(result.gainPct.toFixed(5)));
	const reverse = equivalence(build, { percent: result.gainPct });
	assert.deepEqual(reverse.equivalents.abnormal, result.equivalents.abnormal);
	assert.equal(equivalence(build, { delta: { status: 60, cdmg: 5 } }).equivalents.critical[0], '15.00');
});

test('only TK status is discounted, and weighting still excludes bosses', () => {
	const current = emptyLoadout();
	current.state = configure(current.state, { class: 'Terror Knight' });
	const build = { name: 'TK', current, history: [] };
	const state = current.state;
	const native = equivalents({ ...state, selectedClassPreset: null }, 1);
	const adjusted = equivalents(state, 1);
	assert.ok(Number(adjusted.abnormal[0]) > Number(native.abnormal[0]));
	assert.deepEqual({ ...adjusted, abnormal: native.abnormal }, native);
	const soft = configure(state, { settings: { target: 'soft' } });
	assert.deepEqual(equivalents(soft, 1), equivalents({ ...soft, selectedClassPreset: null }, 1));
	const status = (bossWeight: number) => equivalence(build, {
		delta: { status: 60 }, settings: { bossWeight }
	});
	assert.equal(status(1).gainPct, 0);
	assert.equal(equivalence(build, { cdmg: 1, settings: { bossWeight: 1 } }).equivalents.abnormal[0], '-');
	assert.equal(status(0).equivalents.critical[0], '12.00');
	assert.equal(status(0.3).statusEstimate?.statusPerCdmg, 5);
	assert.equal(equivalence(build, { cdmg: 1, settings: { target: 'soft', bossWeight: 0 } })
		.equivalents.abnormal[0], '5.00');
	assert.ok(status(0.4).gainPct > status(0.5).gainPct);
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
