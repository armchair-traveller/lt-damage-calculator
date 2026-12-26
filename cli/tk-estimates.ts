import { calculateDashboard, makeUiStats, type CalculatorState } from '../src/lib/calculator/model.ts';
import type { Stats } from './stats.ts';

// Optional local notes on these estimates live in research/tk-estimates.md.
// Status per flat CDMG at an equal normal/boss split and the provisional lower limit.
const DEFAULT_STATUS_PER_CDMG = 6;
const MIN_STATUS_PER_CDMG = 5;
const CDMG_PER_RATIO = 8.4;

function statusEstimate(state: CalculatorState) {
	const { raw } = calculateDashboard({
		...state, statsA: makeUiStats({ critical: [100, 0] }), statsB: makeUiStats({ abnormal: [100, 0] })
	});
	const { buffedIncreaseA: crit, buffedIncreaseB: status } = raw;
	const defaultScale = (crit.normal + crit.boss) / ((status.normal + status.boss) * DEFAULT_STATUS_PER_CDMG);
	const mobbingLimit = status.avg > 0 ? crit.avg / (status.avg * MIN_STATUS_PER_CDMG) : 1;
	const scale = Math.min(defaultScale, mobbingLimit);
	if (!(scale > 0 && scale < 1)) return;
	return {
		model: mobbingLimit < defaultScale ? 'Mobbing (tentative)' : 'Terror Knight', scale,
		statusPerCdmg: status.avg > 0 ? Number((crit.avg / (status.avg * scale)).toFixed(2)) : null
	};
}

function ratioEstimate(state: CalculatorState) {
	const { raw } = calculateDashboard({
		...state,
		statsA: makeUiStats({ critical: [CDMG_PER_RATIO, 0] }),
		statsB: makeUiStats({ ratio: [1, 0] })
	});
	const scale = raw.buffedIncreaseA.avg / raw.buffedIncreaseB.avg;
	if (!(scale > 0 && scale < 1)) return;
	return { model: 'Terror Knight', scale, cdmgPerRatio: CDMG_PER_RATIO };
}

// Score each bonus independently and retain any lower value from the base formula.
export function tkEstimates(state: CalculatorState, candidates?: { delta: Stats }[]) {
	const tk = state.selectedClassPreset === 'Terror Knight';
	const status = tk && (!candidates || candidates.some(({ delta }) => delta.abnormal?.[0]))
		? statusEstimate(state) : undefined;
	const ratio = tk && (!candidates || candidates.some(({ delta }) => delta.ratio?.[0]))
		? ratioEstimate(state) : undefined;
	return {
		...(status && { statusEstimate: status }),
		...(ratio && { ratioEstimate: ratio })
	};
}

// Score only the signed net change. Keep original inputs for equips and snapshots.
export function scoredDelta(delta: Stats, estimates: ReturnType<typeof tkEstimates>): Stats {
	const { statusEstimate, ratioEstimate } = estimates;
	if (!statusEstimate && !ratioEstimate) return delta;
	const scored = { ...delta };
	if (statusEstimate && delta.abnormal) scored.abnormal = [delta.abnormal[0] * statusEstimate.scale, 0];
	if (ratioEstimate && delta.ratio) scored.ratio = [delta.ratio[0] * ratioEstimate.scale, 0];
	return scored;
}
