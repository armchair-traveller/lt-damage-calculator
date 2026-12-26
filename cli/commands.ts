import { randomUUID } from 'node:crypto';
import {
	CLASS_PRESETS, TARGETS, calculateDashboard, calculateEquivalenceTables, clearUiStats,
	createDefaultState, makeUiStats, type CalculatorState
} from '../src/lib/calculator/model.ts';
import { SNAPSHOT_FORMULA_VERSION } from '../src/lib/calculator/snapshot-codec.ts';
import { checkKeys, comparisonContext, configure, CONTEXT_KEYS, nameOf, record, type Input } from './context.ts';
import { verifiedEquivalents } from './equivalence.ts';
import { snapshot } from './portable.ts';
import {
	applyDelta, compare, deltaFromTotals, parseStats, patchTotals, scoredDelta, statusEstimate, subtractStats,
	validateState, type Stats
} from './stats.ts';
import { update, type Build, type Loadout } from './storage.ts';

const revision = String(SNAPSHOT_FORMULA_VERSION);

export type LastComparison = {
	id: string;
	formulaRevision: string;
	options: Record<string, Stats>;
	slot?: string;
	current?: Stats;
	context: Input;
};

export function emptyLoadout(): Loadout {
	return { state: createDefaultState(), slots: {}, focus: null, formulaRevision: revision };
}

function slotName(value: unknown) {
	const key = nameOf(value, 'slot').toLowerCase();
	if (Object.hasOwn(Object.prototype, key)) throw new Error('Invalid gear slot.');
	return key;
}

// Totals already include any equipped items. Recording a slot never adds its stats.
export function editLoadout(saved: Loadout, input: Input, creating = false): Loadout {
	checkKeys(input, ['stats', 'delta', 'focus', 'slots', ...CONTEXT_KEYS]);
	if (!Object.keys(input).length) throw new Error('Supply at least one field to update.');
	if (input.delta !== undefined && (creating || input.stats !== undefined)) {
		throw new Error('Use a delta only when updating a build without displayed totals.');
	}
	let state = saved.state;
	if (creating || input.stats !== undefined) {
		state = { ...state, stats: patchTotals(state.stats, input.stats, creating) };
	}
	if (input.delta !== undefined) state = applyDelta(state, parseStats(input.delta));
	const focus = input.focus === undefined ? saved.focus : input.focus;
	if (focus !== null && focus !== 'physical' && focus !== 'magical') {
		throw new Error('Focus must be physical, magical or null.');
	}
	const slots = { ...saved.slots };
	if (input.slots !== undefined) {
		for (const [slot, stats] of Object.entries(record(input.slots, 'slots'))) {
			const key = slotName(slot);
			if (stats === null) delete slots[key];
			else slots[key] = parseStats(stats);
		}
	}
	// With a character sheet alone there's no evidence for additional active buffs.
	if (creating && input.buffs === undefined) input = { ...input, buffs: 'none' };
	return { state: configure(state, input), slots, focus, formulaRevision: revision };
}

function info(build: Build, state = build.current.state, warnings: string[] = []) {
	const { formulaRevision, focus } = build.current;
	const { settings, selectedClassPreset } = state;
	if (formulaRevision !== revision) {
		warnings.push(`Build saved on formula ${formulaRevision}. Results use formula ${revision}.`);
	}
	if (selectedClassPreset && Object.entries(CLASS_PRESETS[selectedClassPreset]).some(
		([key, value]) => settings[key as keyof typeof settings] !== value
	)) {
		warnings.push('Saved factors differ from the current class preset. Reapply the class to use its latest factors.');
	}
	return {
		build: build.name, focus, class: selectedClassPreset,
		target: TARGETS[settings.target].label, bossWeight: settings.bossWeight,
		formulaRevision: revision, ...(warnings.length ? { warnings } : {})
	};
}

export function show(build: Build, warnings: string[] = []) {
	const { state, slots } = build.current;
	validateState(state);
	const dashboard = calculateDashboard(state);
	return {
		...info(build, state, warnings), settings: state.settings, stats: state.stats,
		buffs: state.selectedBuffs, slots, lastId: build.last?.id, undoCount: build.history.length,
		damage: dashboard.raw.buffed, combatPower: dashboard.combatPower.buffed
	};
}

function prior(build: Build, id?: unknown) {
	if (!build.last) throw new Error('No comparison for this build. Run compare first.');
	if (id !== undefined && build.last.id !== id) throw new Error('Comparison changed. Check last before continuing.');
	return build.last;
}

function candidates(last: LastComparison) {
	return Object.entries(last.options).map(([label, stats]) => ({
		label, delta: last.current ? subtractStats(stats, last.current) : stats
	}));
}

export function report(build: Build) {
	const last = prior(build);
	const state = configure(build.current.state, last.context);
	const warnings = last.formulaRevision === revision ? [] : ['The formula changed. Rerun before equipping.'];
	return {
		...info(build, state, warnings), comparison: last,
		...compare(state, candidates(last))
	};
}

export function runComparison(build: Build, input: Input, rerun = false) {
	checkKeys(input, ['options', 'totals', ...CONTEXT_KEYS, ...(rerun ? ['id'] : ['slot', 'current'])]);
	const previous = rerun ? prior(build, input.id) : undefined;
	const { state, slots } = build.current;
	const slot = input.slot === undefined ? previous?.slot : slotName(input.slot);
	const current = input.current !== undefined
		? parseStats(input.current)
		: previous?.current ?? (slot ? slots[slot] : undefined);
	if (slot && !current) {
		throw new Error(`No equipped ${slot} recorded. Supply current item stats or a signed net change without slot.`);
	}
	if (input.totals !== undefined && (current || input.options !== undefined)) {
		throw new Error('Character totals must be compared separately from item bonuses.');
	}
	const options = new Map(Object.entries(previous?.options ?? {}));
	if (input.options !== undefined || input.totals !== undefined) {
		const entries = Object.entries(record(input.options ?? input.totals, 'labeled alternatives'));
		if (!entries.length) throw new Error('Supply at least one labeled alternative.');
		for (const [label, raw] of entries) {
			if (nameOf(label, 'label') !== label) throw new Error('Remove spaces around the label.');
			options.set(label, input.totals !== undefined ? deltaFromTotals(state, raw) : parseStats(raw));
		}
	}
	if (!options.size) throw new Error('Supply options or totals, e.g. {"options":{"A":{"cdmg":50}}}.');
	const context = comparisonContext(state, previous?.context, input);
	build.last = { id: randomUUID().slice(0, 8), formulaRevision: revision,
		options: Object.fromEntries(options), slot, current, context };
	return report(build);
}

export function equip(build: Build, id: string, label: string) {
	const last = prior(build, id);
	if (last.formulaRevision !== revision) throw new Error('Formula changed. Rerun the comparison first.');
	const option = candidates(last).find((entry) => entry.label === label);
	if (!option) throw new Error('Unknown option. Check last for the original labels.');
	const { slot } = last;
	const slots = { ...build.current.slots };
	if (slot) slots[slot] = last.options[label];
	// Temporary boss weights, class and buff choices never become part of an equip.
	update(build, { ...build.current, state: applyDelta(build.current.state, option.delta),
		slots, formulaRevision: revision });
	return { ...info(build), applied: label, slot, delta: option.delta };
}

export function equivalence(build: Build, input: Input) {
	checkKeys(input, ['percent', 'cdmg', 'delta', ...CONTEXT_KEYS]);
	const state = configure(build.current.state, input);
	if (['percent', 'cdmg', 'delta'].filter((k) => k in input).length > 1) {
		throw new Error('Use one of percent, cdmg or delta.');
	}
	const [critical, multiplier] = input.cdmg === undefined ? [0, 0] : parseStats({ cdmg: input.cdmg }).critical!;
	if (multiplier) throw new Error('Use delta to specify Final CDMG.');
	const estimate = statusEstimate(state);
	let perc = input.percent === undefined ? 1 : input.percent;
	if (input.delta !== undefined) {
		const delta = parseStats(input.delta);
		applyDelta(state, delta);
		const statsA = makeUiStats(scoredDelta(delta, estimate), true);
		perc = calculateDashboard({ ...state, statsA }).raw.buffedIncreaseA.avg * 100;
	}
	if (typeof perc !== 'number' || !Number.isFinite(perc)) throw new Error('Expected a finite percent.');
	const byCrit = input.cdmg !== undefined;
	if (byCrit) applyDelta(state, { critical: [critical, 0] });
	const tables = calculateEquivalenceTables(state, { perc, critical });
	const gainPct = byCrit ? tables.criticalIncrease : perc;
	if (!Number.isFinite(gainPct)) throw new Error('Cannot calculate a gain for these stats.');
	return { ...info(build, state), gainPct, ...(estimate && { statusEstimate: estimate }),
		equivalents: verifiedEquivalents(state, gainPct, byCrit ? tables.critical : tables.percent, estimate) };
}

export async function buildSnapshot(build: Build, input: Input) {
	checkKeys(input, ['url', 'last', 'labels']);
	if (input.last !== undefined && typeof input.last !== 'boolean') throw new Error('Use last: true or false.');
	let state = build.current.state;
	if (input.last || input.labels !== undefined) {
		const last = prior(build);
		const entries = new Map(candidates(last).map(({ label, delta }) => [label, delta]));
		const labels = input.labels === undefined ? [...entries.keys()] : input.labels;
		if (!Array.isArray(labels) || !labels.length || labels.length > 2 ||
			!labels.every((label) => entries.has(label))) {
			throw new Error('Select one or two labels from the last comparison for the site.');
		}
		state = { ...configure(state, last.context), statsA: makeUiStats(entries.get(labels[0]), true),
			statsB: labels.length === 2 ? makeUiStats(entries.get(labels[1]), true) : clearUiStats() };
	}
	const url = input.url === undefined ? (process.env.LTDC_SITE_URL || undefined) : input.url;
	if (url !== undefined && typeof url !== 'string') throw new Error('Expected a calculator URL.');
	return snapshot(build.name, state, url);
}
