import { COMPARISON_METRICS, formatDisplayIncrease, formatPointDelta } from './comparison-view.ts';
import { classifyDisplayedComparison } from './comparison.ts';
import { applyClassPreset, createDefaultState, type calculateDashboard, type StatKey } from './model.ts';

type Dashboard = ReturnType<typeof calculateDashboard>;
export type DamageView = ReturnType<typeof damageView>;
export const sides = ['a', 'b'] as const;

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export function exactDamage(value: number) {
	return Number.isFinite(value) ? integer.format(value) : '—';
}

export function compactDamage(value: number) {
	for (const [divisor, suffix] of [[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M']] as const) {
		if (Number.isFinite(value) && Math.abs(value) >= divisor) return (value / divisor).toFixed(3) + suffix;
	}
	return exactDamage(value);
}

export function damageView({ raw }: Dashboard, buffed: boolean, hasChanges: boolean) {
	const damage = buffed
		? { base: raw.buffed, a: raw.buffedA, b: raw.buffedB }
		: { base: raw.base, a: raw.a, b: raw.b };
	const gains = buffed
		? { a: raw.buffedIncreaseA, b: raw.buffedIncreaseB }
		: { a: raw.increaseA, b: raw.increaseB };
	// The average of the two gains can rank changes differently from the average damage.
	// The headline compares damage, matching the values in the Average row.
	const highest = Math.max(damage.base.avg, damage.a.avg, damage.b.avg);
	const isBase = highest === damage.base.avg;
	const tied = damage.a.avg === damage.b.avg;
	const leader = isBase ? 'Base' : tied ? 'A & B' : damage.a.avg > damage.b.avg ? 'Change A' : 'Change B';
	const scale = Math.max(Math.abs(gains.a.avg), Math.abs(gains.b.avg));
	const gap = Math.abs(gains.a.avg - gains.b.avg);
	const gainLeader = classifyDisplayedComparison(gains.a.avg, gains.b.avg, hasChanges && Number.isFinite(gap));
	const gainGap = (gap * 100).toFixed(3);
	const mode = buffed ? 'With buffs' : 'No buffs';
	return {
		damage,
		gains,
		mode,
		hasChanges,
		heading: hasChanges ? (buffed ? 'Highest average' : 'Best unbuffed') : 'Average damage',
		label: hasChanges ? leader : mode,
		gainLeader,
		gainGap,
		gainMargin: gainLeader === 'none' ? null : gainLeader === 'tie'
			? 'A and B are even'
			: `${gainLeader.toUpperCase()} leads by ${gainGap} pp`,
		value: compactDamage(highest),
		exact: exactDamage(highest),
		bars: sides.map((id) => ({
			id,
			label: `Change ${id.toUpperCase()}`,
			value: formatDisplayIncrease(gains[id].avg),
			negative: gains[id].avg < 0,
			width: Number.isFinite(scale) && scale > 0 ? Math.abs(gains[id].avg) / scale * 100 : 0
		})),
		metrics: COMPARISON_METRICS.map(({ id, label }) => ({
			id,
			label: id === 'avg' ? 'Average' : label,
			delta: formatPointDelta(gains.a[id] - gains.b[id])
		}))
	};
}

const magical = new Set([
	'Archmage', 'Pop Star', 'Soulless One', 'Arc Master', 'Force Master', 'Demigod',
	'Shadow Walker', 'Dokkaebi', 'Maestro', 'Jewel Star', 'Rainia'
]);

export function statNames(subject?: string): Record<StatKey, string> {
	const hybrid = !subject || subject === 'Phantom Mage';
	const magic = subject && magical.has(subject);
	return {
		strength: hybrid ? 'Strength / Magic' : magic ? 'Magic' : 'Strength',
		attack: hybrid ? 'Attack / Intensity' : magic ? 'Intensity' : 'Attack',
		critical: 'Critical damage',
		minimum: 'Minimum damage',
		maximum: 'Maximum damage',
		static: 'Static damage',
		normalAdded: 'Normal added',
		bossAdded: 'Boss added',
		normalAmp: 'Normal amp',
		bossAmp: 'Boss amp',
		ratio: 'Stat ratio',
		back: 'Back attack',
		melee: 'Melee damage',
		abnormal: 'Status damage'
	};
}

export function exampleBuild() {
	const state = createDefaultState();
	state.selectedClassPreset = 'Rainia';
	state.settings = applyClassPreset(state.settings, 'Rainia');
	state.statsA.strength[0] = '38000';
	state.statsA.critical[1] = '10';
	state.statsA.bossAdded[0] = '12000';
	state.statsB.attack[1] = '20';
	state.statsB.maximum[0] = '360';
	state.statsB.static[0] = '50000';
	return state;
}
