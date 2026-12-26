import { classifyDisplayedComparison } from '../src/lib/calculator/comparison.ts';
import { rankComparisonPanels, type ComparisonMetricId } from '../src/lib/calculator/comparison-view.ts';
import { applyChanges } from '../src/lib/calculator/formula.js';
import {
	CLASS_PRESETS,
	PERCENTLESS_STATS,
	STAT_KEYS,
	calculateDashboard,
	isTargetKey,
	makeUiStats,
	toNumericStats,
	type CalculatorState,
	type NumericPair,
	type NumericStats,
	type StatKey,
	type UiStats
} from '../src/lib/calculator/model.ts';

import { parseFields } from './rolls.ts';

export type Stats = Partial<Record<StatKey, NumericPair>>;

export function parseStats(input: unknown): Stats {
	const stats: Stats = {};
	for (const [key, [flat = 0, percent = 0]] of parseFields(input)) {
		stats[key] = [flat, percent];
	}
	return stats;
}

export function patchTotals(current: UiStats, input: unknown, requireAll = false): UiStats {
	const fields = parseFields(input, true);
	const stats = { ...current };
	const missing: string[] = [];
	for (const key of STAT_KEYS) {
		const [flat, percent] = fields.get(key) ?? [];
		if (requireAll && (flat === undefined || (percent === undefined && !PERCENTLESS_STATS.has(key)))) {
			missing.push(key);
		}
		if (!fields.has(key)) continue;
		stats[key] = [
			String(flat ?? current[key][0]),
			String(percent ?? (requireAll ? 0 : current[key][1]))
		];
	}
	if (missing.length) throw new Error(`Missing displayed totals or multipliers: ${missing.join(', ')}.`);
	return stats;
}

export function validateState(state: CalculatorState): void {
	const { stats, settings, selectedClassPreset } = state;
	if (!isTargetKey(settings?.target)) throw new Error('Unknown target.');
	if (!state.selectedBuffs || typeof state.selectedBuffs !== 'object' || Array.isArray(state.selectedBuffs)) {
		throw new Error('Missing build buff selections.');
	}
	if (selectedClassPreset !== null && !Object.hasOwn(CLASS_PRESETS, selectedClassPreset)) {
		throw new Error(`Unknown class preset "${selectedClassPreset}".`);
	}
	for (const key of ['aF', 'sF', 'fF'] as const) {
		if (!Number.isFinite(settings[key]) || settings[key] <= 0) {
			throw new Error(`${key} must be a positive number.`);
		}
	}
	for (const key of ['minWeight', 'bossWeight', 'summonWeight', 'backWeight'] as const) {
		if (!Number.isFinite(settings[key]) || settings[key] < 0 || settings[key] > 1) {
			throw new Error(`${key} must be between 0 and 1.`);
		}
	}

	let hasStats = false;
	for (const key of STAT_KEYS) {
		const pair = stats?.[key];
		if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(isStoredNumber)) {
			throw new Error(`Invalid displayed stats for ${key}.`);
		}
		const [flat, percent] = pair.map(Number);
		if (flat < 0 || percent <= -100 || (PERCENTLESS_STATS.has(key) && percent !== 0)) {
			throw new Error(`Invalid total or multiplier for ${key}.`);
		}
		hasStats ||= flat > 0;
	}
	if (!hasStats) throw new Error('Cannot use a build with empty base stats.');
}

// Website drafts allow blank cells. Reject strings the calculator would silently coerce to zero.
function isStoredNumber(value: string) {
	return typeof value === 'string' && (value === '' ||
		(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value))));
}

export function subtractStats(next: Stats, previous: Stats): Stats {
	const result: Stats = {};
	for (const key of STAT_KEYS) {
		if (!next[key] && !previous[key]) continue;
		const [flat, percent] = next[key] ?? [0, 0];
		const [oldFlat, oldPercent] = previous[key] ?? [0, 0];
		result[key] = [flat - oldFlat, percent - oldPercent];
	}
	return result;
}

export function deltaFromTotals(state: CalculatorState, input: unknown): Stats {
	validateState(state);
	const next = patchTotals(state.stats, input);
	validateState({ ...state, stats: next });
	// The stat sheet includes multipliers. Gear deltas are applied before them in applyChanges.
	function rawTotals(stats: UiStats): Stats {
		const raw: Stats = {};
		for (const key of STAT_KEYS) {
			if (next[key] === state.stats[key]) continue;
			const [total, percent] = stats[key].map(Number);
			raw[key] = [total / (1 + percent / 100), percent];
		}
		return raw;
	}
	return subtractStats(rawTotals(next), rawTotals(state.stats));
}

// Drop only binary arithmetic noise when turning calculated totals back into input text.
function displayTotal(value: number) {
	const rounded = Number(value.toPrecision(15));
	const noise = 2 * Number.EPSILON * Math.abs(value);
	return String(Math.abs(rounded - value) <= noise ? rounded : value);
}

export function applyDelta(state: CalculatorState, delta: Stats): CalculatorState {
	validateState(state);
	const changed = applyChanges(toNumericStats(state.stats), delta) as NumericStats;
	const stats = { ...state.stats };
	for (const key of STAT_KEYS) {
		const pair = delta[key];
		if (!pair || (pair[0] === 0 && pair[1] === 0)) continue;
		const [flat, percent] = changed[key];
		stats[key] = [displayTotal(flat), pair[1] === 0 ? state.stats[key][1] : displayTotal(percent)];
	}
	const updated = { ...state, stats };
	validateState(updated);
	return updated;
}

// Nova estimate for Terror Knight. Calibrate against the buffed build at an equal
// normal/boss split, then let the real enemy mix weight the two gains as usual.
const NOVA_STATUS_PER_CDMG = 6;
const MIN_STATUS_PER_CDMG = 5; // Provisional for dungeons with more mobbing.

export function statusEstimate(state: CalculatorState) {
	if (state.selectedClassPreset !== 'Terror Knight') return;
	const { raw } = calculateDashboard({
		...state, statsA: makeUiStats({ critical: [100, 0] }), statsB: makeUiStats({ abnormal: [100, 0] })
	});
	const { buffedIncreaseA: crit, buffedIncreaseB: status } = raw;
	const novaScale = (crit.normal + crit.boss) / ((status.normal + status.boss) * NOVA_STATUS_PER_CDMG);
	const mobbingLimit = status.avg > 0 ? crit.avg / (status.avg * MIN_STATUS_PER_CDMG) : 1;
	const scale = Math.min(novaScale, mobbingLimit);
	// Only discount status. Some targets already value it less than the estimate.
	if (!(scale > 0 && scale < 1)) return;
	return {
		model: mobbingLimit < novaScale ? 'Mobbing (tentative)' : 'Nova', scale,
		statusPerCdmg: status.avg > 0 ? Number((crit.avg / (status.avg * scale)).toFixed(2)) : null
	};
}

// Only score the net change. Stored stats, item lines and exports stay exact.
export function scoredDelta(delta: Stats, estimate: ReturnType<typeof statusEstimate>): Stats {
	if (!estimate || !delta.abnormal?.[0]) return delta;
	return { ...delta, abnormal: [delta.abnormal[0] * estimate.scale, 0] };
}

export function compare(state: CalculatorState, candidates: { label: string; delta: Stats }[]) {
	validateState(state);
	if (!candidates.length) throw new Error('Provide at least one candidate.');
	const estimate = candidates.some(({ delta }) => delta.abnormal?.[0]) ? statusEstimate(state) : undefined;
	const seen = new Set<string>();
	const rows = candidates.map(({ label, delta }) => {
		if (typeof label !== 'string' || !label.trim() || seen.has(label.trim())) {
			throw new Error('Candidate labels must be nonempty and unique.');
		}
		seen.add(label.trim());
		// An impossible swap must fail the same way in preview and when saved.
		applyDelta(state, delta);
		// A predicts the actual sheet after equipping. B scores the same option for ranking.
		const { raw, combatPower } = calculateDashboard({
			...state, statsA: makeUiStats(delta, true),
			statsB: makeUiStats(scoredDelta(delta, estimate), true)
		});
		if (raw.buffed.normal <= 0 || raw.buffed.boss <= 0) {
			throw new Error('Base damage must be positive against both enemies. Check the build and target.');
		}
		const gains = raw.buffedIncreaseB;
		if (![...Object.values(gains), combatPower.buffed.total, combatPower.buffedA.total,
			raw.buffed.avg, raw.buffedA.avg].every(Number.isFinite)) {
			throw new Error(`Invalid damage or combat power for "${label}". Check the stat values.`);
		}
		return {
			label, gains, rawIncrease: gains.avg, rawDamage: raw.buffedA.avg,
			combatPower: Math.round(combatPower.buffedA.total),
			currentCombatPower: Math.round(combatPower.buffed.total),
			currentAvgDamage: Math.round(raw.buffed.avg)
		};
	});

	const sorted = rankComparisonPanels(rows).sort((a, b) => a.rank - b.rank);
	function winners(metric: ComparisonMetricId) {
		const best = Math.max(...rows.map((row) => row.gains[metric]));
		return sorted.filter((row) => classifyDisplayedComparison(row.gains[metric], best) === 'tie')
			.map((row) => row.label);
	}
	const first = sorted[0];
	const pct = (gain: number) => Number((gain * 100).toFixed(5));
	return {
		...(estimate && { statusEstimate: estimate }),
		winners: { avg: winners('avg'), normal: winners('normal'), boss: winners('boss') },
		keepCurrent: classifyDisplayedComparison(first.rawIncrease, 0) !== 'a',
		currentCombatPower: first.currentCombatPower,
		currentAvgDamage: first.currentAvgDamage,
		ranking: sorted.map(({ label, gains, rawDamage, combatPower }) => ({
			label,
			gainPct: { avg: pct(gains.avg), normal: pct(gains.normal), boss: pct(gains.boss) },
			combatPower,
			avgDamage: Math.round(rawDamage)
		}))
	};
}
