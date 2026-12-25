import {
	applyClassPreset,
	buffs,
	CLASS_PRESETS,
	createDefaultState,
	matchClassPreset,
	normalizeSelectedBuffs,
	PERCENTLESS_STATS,
	STAT_LABELS,
	TARGETS,
	toggleBuffTier,
	type CalculatorState,
	type SelectedBuffs
} from '../src/lib/calculator/model.ts';
import { validateState } from './stats.ts';

export type Input = Record<string, unknown>;

export function record(value: unknown, label: string): Input {
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		throw new Error(`Expected ${label} to be a JSON object.`);
	}
	return value as Input;
}

export function checkKeys(input: Input, allowed: string[]) {
	for (const key of Object.keys(input)) {
		if (!allowed.includes(key)) throw new Error(`Unexpected field "${key}". Expected ${allowed.join(', ')}.`);
	}
}

export function nameOf(value: unknown, label: string) {
	if (typeof value !== 'string' || !value.trim() || value.trim().length > 120) {
		throw new Error(`Expected a nonempty ${label} up to 120 characters.`);
	}
	return value.trim();
}

const tiers = buffs as Record<string, Record<string, Record<string, unknown>>>;
export function catalog() {
	return {
		stats: STAT_LABELS,
		rolls: { 'CDMG, Min, Max': 'flat even with %, use Final for multiplier',
			'Dual Damage / Damage': 'both min and max', 'Static Damage %': 'multiplier unless levelled Dual Static' },
		singleValue: [...PERCENTLESS_STATS],
		classes: Object.keys(CLASS_PRESETS),
		targets: Object.fromEntries(Object.entries(TARGETS).map(([key, target]) => [key, target.label])),
		settings: createDefaultState().settings,
		buffs: Object.fromEntries(Object.entries(tiers).map(([tier, groups]) => [
			tier, Object.fromEntries(Object.entries(groups).map(([group, choices]) => [group, Object.keys(choices)]))
		]))
	};
}

function chooseBuffs(saved: SelectedBuffs, input: unknown) {
	const selected = normalizeSelectedBuffs(saved);
	if (input === undefined) return selected;
	if (input === 'default') return createDefaultState().selectedBuffs;
	if (input === 'none') return toggleBuffTier(selected, 'Clear');
	if (Array.isArray(input)) {
		let result = toggleBuffTier(selected, 'Clear');
		for (const tier of new Set(input)) {
			if (typeof tier !== 'string' || !Object.hasOwn(tiers, tier)) throw new Error(`Unknown buff tier "${tier}".`);
			result = toggleBuffTier(result, tier);
		}
		return result;
	}
	const changes = record(input, 'buffs');
	checkKeys(changes, Object.keys(tiers));
	for (const [tier, value] of Object.entries(changes)) {
		const groups = record(value, tier);
		checkKeys(groups, Object.keys(tiers[tier]));
		for (const [group, choice] of Object.entries(groups)) {
			const available = tiers[tier][group];
			if (group === 'single') {
				const singles = record(choice, 'individual buffs');
				checkKeys(singles, Object.keys(available));
				for (const [name, enabled] of Object.entries(singles)) {
					if (typeof enabled !== 'boolean') throw new Error(`Expected true or false for "${name}".`);
					(selected[tier].single as Record<string, boolean>)[name] = enabled;
				}
			} else {
				if (typeof choice !== 'string' || (choice !== 'None' && !Object.hasOwn(available, choice))) {
					throw new Error(`Unknown choice for ${tier} / ${group}. Run ./lt catalog.`);
				}
				selected[tier][group] = choice;
			}
		}
	}
	return selected;
}

export const CONTEXT_KEYS = ['class', 'settings', 'buffs'];

const factorKeys = Object.keys(Object.values(CLASS_PRESETS)[0]);

// Carry hypothetical choices through follow-ups without changing the saved build.
export function comparisonContext(state: CalculatorState, prior: Input = {}, input: Input) {
	const context = { ...prior };
	if (input.class !== undefined) context.class = input.class;
	if (input.settings !== undefined || (input.class !== undefined && prior.settings)) {
		const settings = { ...record(prior.settings ?? {}, 'settings') };
		if (input.class !== undefined) {
			for (const key of factorKeys) delete settings[key];
		}
		context.settings = input.settings === undefined
			? settings
			: { ...settings, ...record(input.settings, 'settings') };
	}
	if (input.buffs !== undefined) {
		context.buffs = prior.buffs !== undefined && !Array.isArray(input.buffs) && typeof input.buffs === 'object'
			? chooseBuffs(chooseBuffs(state.selectedBuffs, prior.buffs), input.buffs)
			: input.buffs;
	}
	return context;
}

export function configure(state: CalculatorState, input: Input): CalculatorState {
	let settings = state.settings;
	let selectedClassPreset = state.selectedClassPreset;
	if (input.class !== undefined) {
		const name = nameOf(input.class, 'class');
		if (!Object.hasOwn(CLASS_PRESETS, name)) throw new Error(`Unknown class "${name}". Run ./lt catalog.`);
		settings = applyClassPreset(settings, name);
		selectedClassPreset = name;
	}
	if (input.settings !== undefined) {
		const changes = record(input.settings, 'settings');
		checkKeys(changes, Object.keys(settings));
		settings = { ...settings, ...changes };
		if (Object.keys(changes).some((key) => factorKeys.includes(key))) {
			selectedClassPreset = matchClassPreset(settings) ?? null;
		}
	}
	const next = {
		...state, settings, selectedClassPreset,
		selectedBuffs: chooseBuffs(state.selectedBuffs, input.buffs)
	};
	validateState(next);
	return next;
}
