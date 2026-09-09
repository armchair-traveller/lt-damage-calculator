import { describe, expect, it } from 'vitest';
import { applyChanges, calculateCombatPower } from './formula.js';
import {
	calculateDashboard,
	createDefaultState,
	getBuffStats,
	makeUiStats,
	toNumericStats,
	type CombatPower
} from './model.js';

const fixture = toNumericStats(makeUiStats({
	attack: [100, 0], strength: [1000, 0], ratio: [20, 0], static: [200, 0],
	normalAdded: [300, 0], bossAdded: [500, 0], critical: [200, 0],
	minimum: [100, 0], maximum: [300, 0], normalAmp: [50, 0], bossAmp: [100, 0]
}));

describe('upstream combat power estimates', () => {
	it('matches an independently calculated direct/summon fixture', () => {
		const result = calculateCombatPower(fixture);
		expect(result.direct).toBeCloseTo(2.53918, 10);
		expect(result.summon).toBeCloseTo(0.93591519, 10);
		expect(result.total).toBeCloseTo(1.737547595, 10);
	});

	it('caps amplification and clamps minimum to maximum', () => {
		const capped = structuredClone(fixture);
		capped.normalAmp[0] = 100;
		capped.minimum[0] = capped.maximum[0];
		const exceeded = structuredClone(capped);
		exceeded.normalAmp[0] = 180;
		exceeded.bossAmp[0] = 250;
		exceeded.minimum[0] = 500;
		expect(calculateCombatPower(exceeded)).toEqual(calculateCombatPower(capped));
	});

	it('returns zero for blank stats', () => {
		expect(calculateCombatPower(toNumericStats(makeUiStats({}, true)))).toEqual({
			direct: 0, summon: 0, total: 0
		});
	});

	it('uses displayed values and ignores damage-only positional bonuses', () => {
		const stats = structuredClone(fixture);
		stats.attack[1] = 200;
		stats.strength[1] = 300;
		stats.back[0] = stats.melee[0] = stats.abnormal[0] = 500;
		expect(calculateCombatPower(stats)).toEqual(calculateCombatPower(fixture));
	});

	it('coerces string deltas before adding percentages', () => {
		expect(applyChanges({ strength: ['120', '20'] }, { strength: ['10', '5'] }))
			.toEqual({ strength: [137.5, 25] });
	});

	it('reports all six builds with changes and buffs stacked', () => {
		const state = createDefaultState();
		state.statsA.attack = ['200', '7'];
		state.statsA.strength = ['1000', '3'];
		state.statsB.critical = ['-200', '5'];
		const base = toNumericStats(state.stats);
		const a = applyChanges(base, toNumericStats(state.statsA));
		const b = applyChanges(base, toNumericStats(state.statsB));
		const buffs = getBuffStats(state.selectedBuffs);
		const scenarios = { base, a, b, buffed: applyChanges(base, buffs), buffedA: applyChanges(a, buffs), buffedB: applyChanges(b, buffs) };
		const actual = calculateDashboard(state).combatPower;
		for (const key of Object.keys(scenarios) as Array<keyof typeof scenarios>) {
			const expected = calculateCombatPower(scenarios[key]);
			for (const component of ['direct', 'summon', 'total'] as Array<keyof CombatPower>) {
				expect(actual[key][component], `${key}.${component}`).toBeCloseTo(expected[component], 6);
			}
		}
		expect(actual.a.total).not.toBe(actual.base.total);
		expect(actual.buffedA.total).not.toBe(actual.a.total);
	});

	it('keeps CBP independent of target and combat settings while damage changes', () => {
		const state = createDefaultState();
		const before = calculateDashboard(state);
		state.settings = {
			target: 'soft', aF: 30000, sF: 200, fF: 200,
			bossWeight: 1, summonWeight: 0, backWeight: 1, minWeight: 0
		};
		const after = calculateDashboard(state);
		expect(after.combatPower).toEqual(before.combatPower);
		expect(after.raw.base.avg).not.toBe(before.raw.base.avg);
	});
});
