import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	calculateDashboard,
	clearUiStats,
	createDefaultState,
	makeUiStats,
	toNumericStats
} from '../src/lib/calculator/model.ts';
import {
	applyDelta,
	compare,
	deltaFromTotals,
	parseStats,
	patchTotals,
	subtractStats,
	validateState
} from './stats.ts';

test('maps shortcuts, labels and signed multipliers without mistaking amp for a multiplier', () => {
	assert.deepEqual(parseStats({ STR: '1%', 'STR Ratio': '1%' }), { strength: [0, 1], ratio: [1, 0] });
	assert.deepEqual(parseStats({ 'Strength Ratio': '-2%' }), { ratio: [-2, 0] });
	assert.deepEqual(parseStats({
		CDMG: 50, atk: '+5%', str: [-100, 2], boss_amp: '-3.5%', 'Status Damage': '+7'
	}), {
		critical: [50, 0], attack: [0, 5], strength: [-100, 2], bossAmp: [-3.5, 0], abnormal: [7, 0]
	});
});

test('rejects ambiguous, unsupported and malformed inputs instead of silently using zero', () => {
	for (const input of [
		null, [], {}, { cdmg: 1, critical: 2 }, { critChance: 5 }, { constructor: 3 },
		{ atk: '5%?' }, { atk: '1,2' }, { str: [1] }, { str: [1, 0, 0] }, { atk: [1, '2'] }, { status: [1, 2] },
		{ atk: null }, { str: '' }, { crit: false }, { atk: Infinity }, { crit: [0, NaN] }
	]) {
		assert.throws(() => parseStats(input));
	}
});

test('patches displayed values independently and requires all totals and multipliers on creation', () => {
	const { stats } = createDefaultState();
	const updated = patchTotals(stats, { atk: 65000, finalCrit: '0%', bossAmp: '75.5%' });
	assert.deepEqual(updated.attack, ['65000', stats.attack[1]]);
	assert.deepEqual(updated.critical, [stats.critical[0], '0']);
	assert.deepEqual(updated.bossAmp, ['75.5', '0']);
	assert.deepEqual(updated.strength, stats.strength);
	assert.deepEqual(stats, createDefaultState().stats);

	const all = { ...toNumericStats(stats), normalAmp: 75.1 };
	assert.deepEqual(patchTotals(clearUiStats(), all, true), stats);
	assert.throws(() => patchTotals(stats, { ...all, attack: 123 }, true), /attack/);
	assert.throws(() => patchTotals(stats, { attack: [123, 5] }, true), /strength/);
});

test('accepts blank site cells but rejects empty, invalid or impossible builds', () => {
	const state = createDefaultState();
	validateState({ ...state, stats: { ...state.stats, melee: ['', ''] } });
	assert.throws(() => validateState({ ...state, stats: clearUiStats() }), /empty/);
	for (const pair of [['?', '0'], ['70%', '0'], ['250', '-100'], ['-1', '0'], ['1e500', '']]) {
		assert.throws(() => validateState({ ...state, stats: makeUiStats({ attack: pair }) }), /attack/);
	}
	for (const update of [{ bossWeight: 2 }, { backWeight: -1 }, { fF: NaN }, { aF: 0 }]) {
		assert.throws(() => validateState({ ...state, settings: { ...state.settings, ...update } }));
	}
});

test('swaps subtract existing equipment and apply only the net change before multipliers', () => {
	const state = createDefaultState();
	state.stats.strength = ['005549394', '438.00'];
	const delta = subtractStats(
		parseStats({ cdmg: 80, max: 25, str: 30 }),
		parseStats({ atk: '2%', cdmg: 50, str: 30 })
	);
	assert.deepEqual(delta, { attack: [0, -2], critical: [30, 0], maximum: [25, 0], strength: [0, 0] });
	const updated = applyDelta(state, delta);
	assert.deepEqual(updated.stats.strength, state.stats.strength);
	assert.equal(updated.stats.attack[1], '372');
	assert.ok(Math.abs(Number(updated.stats.critical[0]) - (8811 + 30 * 1.38)) < 1e-8);
	assert.deepEqual(state.stats.critical, ['8811', '38']);
	assert.throws(() => applyDelta(state, { critical: [0, -138] }), /critical/);
});

test('character-sheet totals round-trip through gear deltas and match the dashboard after buffs', () => {
	const state = createDefaultState();
	const target = { attack: [60123, 387], cdmg: 8800, finalMin: '33%', bossAmp: '73.2%' };
	const delta = deltaFromTotals(state, target);
	assert.deepEqual(Object.keys(delta).sort(), ['attack', 'bossAmp', 'critical', 'minimum']);
	const changed = applyDelta(state, delta);
	const expected = { ...state, stats: patchTotals(state.stats, target) };
	const actualStats = toNumericStats(changed.stats);
	for (const [key, pair] of Object.entries(toNumericStats(expected.stats))) {
		const [flat, percent] = actualStats[key as keyof typeof actualStats];
		assert.ok(Math.abs(flat - pair[0]) < 1e-8);
		assert.equal(percent, pair[1]);
	}
	const result = compare(state, [{ label: 'new totals', delta }]);
	assert.equal(result.ranking[0].avgDamage, Math.round(calculateDashboard(expected).raw.buffed.avg));
});

test('orders by weighted buffed gains, reports exceptions and ignores stale UI candidates', () => {
	const state = createDefaultState();
	state.statsA.attack = ['999', '100'];
	state.statsB.critical = ['125', '75'];
	const choices = [
		{ label: 'attack', delta: parseStats({ atk: '5%' }) },
		{ label: 'crit', delta: parseStats({ cdmg: 50 }) }
	];
	const result = compare(state, choices);
	assert.deepEqual(result.winners, { avg: ['crit'], normal: ['crit'], boss: ['attack'] });
	assert.equal(result.keepCurrent, false);
	assert.equal(result.currentCombatPower, 3928155);
	assert.deepEqual(result.ranking.map((row) => row.label), ['crit', 'attack']);
	assert.deepEqual(result.ranking[0].gainPct, { avg: 0.62044, normal: 0.63093, boss: 0.60996 });
	assert.equal(result.ranking[0].combatPower, 3956335);
	const bossOnly = { ...state, settings: { ...state.settings, bossWeight: 1 } };
	assert.deepEqual(compare(bossOnly, choices).winners.avg, ['attack']);
});

test('handles near ties, no upgrades, and duplicate labels', () => {
	const state = createDefaultState();
	const choices = [
		{ label: 'A', delta: parseStats({ cdmg: -25 }) },
		{ label: 'B', delta: parseStats({ cdmg: -25.001 }) },
		{ label: 'C', delta: parseStats({ cdmg: -26 }) }
	];
	const result = compare(state, choices);
	assert.equal(result.keepCurrent, true);
	assert.deepEqual(result.winners.avg, ['A', 'B']);
	assert.deepEqual(result.winners.boss, ['A', 'B']);
	assert.equal(compare(state, [{ label: 'same', delta: {} }]).keepCurrent, true);
	assert.throws(() => compare(state, []));
	assert.throws(() => compare(state, [choices[0], choices[0]]), /unique/);
});

test('ordinary crit, min and max tooltip percentages are points unless marked Final', () => {
	assert.deepEqual(parseStats({
		'Dual Critical Damage': '50%', 'Final Critical Damage': '3%',
		'Physical / Magic Min Damage': '+6%', 'final min': 2,
		'Max Damage %': -20, 'FINAL Dual Max. DMG': '-1%'
	}), { critical: [50, 3], minimum: [6, 2], maximum: [-20, -1] });
	assert.deepEqual(parseStats({ cdmg: '7%' }), { critical: [7, 0] });
	assert.deepEqual(parseStats({ 'final cdmg': '7%' }), { critical: [0, 7] });
	assert.deepEqual(parseStats({ cdmg: [7, 2] }), { critical: [7, 2] });
	assert.deepEqual(patchTotals(createDefaultState().stats, {
		critical: '9001%', 'Final crit': '45%'
	}).critical, ['9001', '45']);
});

test('Dual Damage stacks with individual minimum and maximum rolls', () => {
	const both = { minimum: [10, 0], maximum: [10, 0] };
	for (const label of ['Damage', 'Dual Damage', 'Lv. 1 Dual Damage', 'Min. / Max Damage', 'DMG']) {
		assert.deepEqual(parseStats({ [label]: '10%' }), both);
	}
	assert.deepEqual(parseStats({ 'Dual DMG': '10%', max: '3%', 'final max': 1 }),
		{ minimum: [10, 0], maximum: [13, 1] });
	assert.deepEqual(parseStats({ 'Dual Max Damage': '5%' }), { maximum: [5, 0] });
	assert.throws(() => patchTotals(createDefaultState().stats, { damage: 5 }), /separately/);
});

test('levelled Dual Static Damage adds flat points despite the percent sign', () => {
	assert.deepEqual(parseStats({ 'Static Damage': '10%' }), { static: [0, 10] });
	assert.deepEqual(parseStats({ 'Dual Static Damage': '3%' }), { static: [0, 3] });
	assert.deepEqual(parseStats({ 'Lv. 1 Dual Static Damage': '1,500%' }), { static: [1500, 0] });
	assert.deepEqual(parseStats({ static: 5000, 'Final Static': 5 }), { static: [5000, 5] });
	assert.deepEqual(parseStats({ 'Boss Added Damage': '3%', 'Normal Damage Amplification': '3%' }),
		{ bossAdded: [0, 3], normalAmp: [3, 0] });
});
