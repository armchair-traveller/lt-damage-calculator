import { describe, expect, it } from 'vitest';
import { calculateDashboard, calculateEquivalenceTables, createDefaultState, toggleBuffTier } from './model.js';
import { damageView, exampleBuild, statNames } from './damage-view.js';
import { buildWorkbenchCellImpacts, buildWorkbenchImpactRows } from './workbench-impact.js';

describe('damage report', () => {
	it('keeps the example separate from a fresh build', () => {
		const sample = exampleBuild();
		const state = createDefaultState();
		const view = damageView(calculateDashboard(state), true, false);
		expect(sample.selectedClassPreset).toBe('Rainia');
		expect(state.selectedClassPreset).toBeNull();
		expect(view.heading).toBe('Average damage');
		expect(view.gainMargin).toBeNull();
		expect(view.value).toBe('38.010B');
		expect(view.bars.map(bar => bar.width)).toEqual([0, 0]);
	});

	it('matches the Rainia comparison and changes every impact when buffs are excluded', () => {
		const state = exampleBuild();
		const report = calculateDashboard(state);
		const buffed = damageView(report, true, true);
		expect(buffed.label).toBe('Change A');
		expect(buffed.value).toBe('40.287B');
		expect(buffed.bars.map(bar => bar.value)).toEqual(['+7.986%', '+6.313%']);
		expect(buffed.metrics[0].delta).toBe('+1.674 pp');
		expect(buffed.gainMargin).toBe('A leads by 1.674 pp');
		expect(buffed.bars[1].width).toBeCloseTo(79.05, 1);
		const regular = damageView(report, false, true);
		expect(regular.value).toBe('31.263B');
		expect(regular.bars.map(bar => bar.value)).toEqual(['+8.228%', '+6.658%']);

		const magicOnly = createDefaultState();
		magicOnly.settings = state.settings;
		magicOnly.statsA.strength = state.statsA.strength;
		const impact = calculateDashboard(magicOnly).raw.increaseA.avg;
		expect(buildWorkbenchImpactRows(state, false)[0].aImpact).toBe(impact);
		expect(buildWorkbenchCellImpacts(state, false)[0].value).toBe(impact);
	});

	it('uses the selected damage mode for equivalence without changing active buffs', () => {
		const state = exampleBuild();
		const values = { perc: 1, critical: 10 };
		const original = calculateEquivalenceTables(state, values);
		const cleared = { ...state, selectedBuffs: toggleBuffTier(state.selectedBuffs, 'Clear') };
		const withoutBuffs = calculateEquivalenceTables(state, values, false);
		const reference = calculateEquivalenceTables(cleared, values);
		expect(withoutBuffs.percent).toEqual(reference.percent);
		expect(withoutBuffs.critical).toEqual(reference.critical);
		expect(withoutBuffs.criticalIncrease).toBeCloseTo(reference.criticalIncrease, 12);
		expect(withoutBuffs.percent).not.toEqual(original.percent);
		expect(calculateEquivalenceTables(state, values, true)).toEqual(original);
	});

	it('keeps negative gains visible but never calls them an upgrade', () => {
		const state = createDefaultState();
		state.statsA.attack[0] = '-500';
		state.statsB.attack[0] = '-1000';
		const view = damageView(calculateDashboard(state), true, true);
		expect(view.label).toBe('Base');
		expect(view.bars.map(bar => bar.negative)).toEqual([true, true]);
		expect(view.bars[1].width).toBe(100);
	});

	it('reports an exact tie and compares absolute damage independently of weighted gain', () => {
		const state = createDefaultState();
		state.statsA.attack[0] = state.statsB.attack[0] = '1000';
		const report = calculateDashboard(state);
		expect(damageView(report, true, true).label).toBe('A & B');
		expect(damageView(report, true, true).gainMargin).toBe('A and B are even');
		report.raw.buffedB.avg += 1_000_000;
		report.raw.buffedIncreaseB.avg -= .01;
		const view = damageView(report, true, true);
		expect(view.label).toBe('Change B');
		expect(view.gainMargin).toBe('A leads by 1.000 pp');
		expect(view.bars[0].width).toBe(100);
	});

	it('uses the relevant stat names per class, including hybrid classes', () => {
		expect(statNames('Rainia').strength).toBe('Magic');
		expect(statNames('Wind Stalker').strength).toBe('Strength');
		expect(statNames('Gatekeeper')).toMatchObject({ strength: 'Strength', attack: 'Attack' });
		expect(statNames('Windia')).toMatchObject({ strength: 'Strength', attack: 'Attack' });
		expect(statNames('Phantom Mage').attack).toBe('Attack / Intensity');
		expect(statNames().strength).toBe('Strength / Magic');
	});
});
