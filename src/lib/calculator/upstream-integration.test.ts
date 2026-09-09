import { describe, expect, it } from 'vitest';
import legacyState from './fixtures/pre-upstream-state.json';
import {
	applyClassPreset, createDefaultState, getBuffStats, normalizeSelectedBuffs,
	normalizeState, toggleBuffTier, type SelectedBuffs
} from './model.js';

describe('upstream balance data integration', () => {
	it('preserves moved legacy choices and applies the replacement Alvis buff', () => {
		const legacy = structuredClone(legacyState);
		legacy.selectedBuffs.Maxed.single['Fisherman Blessing'] = true;
		const normalized = normalizeState(legacy);
		expect(normalized.settings).toEqual(legacy.settings);
		expect(normalized.selectedBuffs.Minimal).toMatchObject({
			Booster: 'Union Critical Booster',
			single: { 'Guild Banana/Juice': true, 'Fatal Perfume': true, 'Alvis Helper Potion': true }
		});
		expect(normalized.selectedBuffs.Midterm.single).toMatchObject({ 'Fisherman Blessing': true });
		expect(normalized.selectedBuffs.Midterm).not.toHaveProperty('Rep Food');
		expect(normalizeState(normalized)).toEqual(normalized);
	});

	it('prefers explicit current selections, including disabled values', () => {
		const selected: SelectedBuffs = {
			Minimal: { Booster: 'None', single: { 'Guild Banana/Juice': false, 'Fatal Perfume': false, 'Alvis Helper Potion': false } },
			Midterm: { Booster: 'Union Critical Booster', 'Alvis Helper Potion': 'Critical', single: { 'Guild Banana/Juice': true, 'Fatal Perfume': true, 'Fisherman Blessing': false } },
			Maxed: { single: { 'Fisherman Blessing': true } }
		};
		const result = normalizeSelectedBuffs(selected);
		expect(result.Minimal.Booster).toBe('None');
		expect(result.Minimal.single).toMatchObject({ 'Guild Banana/Juice': false, 'Fatal Perfume': false, 'Alvis Helper Potion': false });
		expect(result.Midterm.single).toMatchObject({ 'Fisherman Blessing': false });
	});

	it.each(['Basic Stats %', 'Minimum', 'Maximum', 'Critical'])('migrates an enabled legacy Alvis %s selection', (choice) => {
		const selected = normalizeSelectedBuffs({ Midterm: { 'Alvis Helper Potion': choice } });
		expect(getBuffStats(selected).attack).toEqual([0, 5]);
		expect(getBuffStats(selected).critical).toEqual([20, 0]);
	});

	it('keeps cleared buffs off after migration and tier toggling', () => {
		const none = normalizeSelectedBuffs({ Midterm: { 'Alvis Helper Potion': 'None' } });
		expect(Object.values(getBuffStats(none)).flat().every((value) => value === 0)).toBe(true);
		const enabled = toggleBuffTier(none, 'Minimal');
		expect(enabled.Minimal.Booster).toBe('Union Critical Booster');
		expect(enabled.Minimal.single).toMatchObject({ 'Alvis Helper Potion': true });
		expect(toggleBuffTier(enabled, 'Clear')).toEqual(none);
	});

	it('uses the new target by default and loads old targets without resetting them', () => {
		expect(createDefaultState().settings.target).toBe('sLv5');
		for (const target of ['soft', '7k', 'sLv5']) {
			expect(normalizeState({ settings: { target } }).settings.target).toBe(target);
		}
		expect(normalizeState({ settings: { target: 'toString' } }).settings.target).toBe('sLv5');
	});

	it('applies refreshed presets only when selected, preserving saved custom factors', () => {
		const saved = normalizeState({ ...legacyState, selectedClassPreset: 'Dokkaebi' });
		expect(saved.settings).toEqual(legacyState.settings);
		expect(saved.selectedClassPreset).toBe('Dokkaebi');
		expect(applyClassPreset(saved.settings, 'Gatekeeper')).toMatchObject({
			aF: 7020, sF: 126, fF: 144, summonWeight: 0.475, backWeight: 0.225, target: '7k'
		});
	});
});
