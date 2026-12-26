import {
	calculateDashboard, makeUiStats, STAT_KEYS, type CalculatorState, type StatKey
} from '../src/lib/calculator/model.ts';
import { applyDelta, type Stats } from './stats.ts';
import { scoredDelta, tkEstimates } from './tk-estimates.ts';

type Table = Record<StatKey, [string, string]>;

export function verifiedEquivalents(
	state: CalculatorState, gainPct: number, table: Table, estimates = tkEstimates(state)
): Table {
	const sign = Math.sign(gainPct);
	const target = Math.abs(gainPct);
	function verify(key: StatKey, column: 0 | 1): string {
		const cell = table[key][column];
		if (cell === '-' || cell === 'N/A') return cell;
		let amount = Number(cell.replace(/%$/, ''));
		if (!Number.isFinite(amount) || !Number.isFinite(target)) return '-';
		if (target === 0) return column ? '0.00%' : '0.00';

		const delta = (value: number): Stats => ({ [key]: column ? [0, value] : [value, 0] });
		function gain(value: number) {
			const statsA = makeUiStats(scoredDelta(delta(value), estimates));
			return calculateDashboard({ ...state, statsA }).raw.buffedIncreaseA.avg * 100;
		}

		// Resolve both sides of a live estimate in stat units. Different amounts
		// of flat CDMG can give the same gain rounded to two decimal places.
		const calibrated = (key === 'abnormal' && estimates.statusEstimate)
			|| (key === 'ratio' && estimates.ratioEstimate)
			|| (key === 'critical' && column === 0 && (estimates.statusEstimate || estimates.ratioEstimate));
		if (calibrated || target < 0.01 || gain(amount).toFixed(2) !== gainPct.toFixed(2)) {
			// A single stat's contribution is monotone, but it can plateau or change slope.
			// Find a bracket then bisect it using the calculator itself, in either direction.
			function reaches(n: number) {
				const actual = sign * gain(sign * n);
				return Number.isFinite(actual) && actual >= target * (1 - 1e-12);
			}
			let low = 0;
			let high = Math.max(1, Math.abs(amount));
			for (let i = 0; !reaches(high); i++) {
				if (i === 48) return '-';
				high *= 2;
			}
			for (let i = 0; i < 60 && high - low > 1e-8; i++) {
				const mid = (low + high) / 2;
				if (reaches(mid)) high = mid;
				else low = mid;
			}
			amount = Number((sign * high).toFixed(2));
		}
		if (amount < 0) {
			// A loss may be mathematically possible only by removing more than we have.
			try {
				applyDelta(state, delta(amount));
			} catch {
				return '-';
			}
		}
		return amount.toFixed(2) + (column ? '%' : '');
	}

	const result = { ...table };
	for (const key of STAT_KEYS) result[key] = [verify(key, 0), verify(key, 1)];
	return result;
}
