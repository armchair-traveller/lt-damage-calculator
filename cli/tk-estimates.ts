import { calculateDashboard, makeUiStats, type CalculatorState } from '../src/lib/calculator/model.ts';
import type { Stats } from './stats.ts';

// Live Terror Knight damage tests in Nova put 6 Status Effect Damage near
// 1 flat CDMG at a 50/50 split. The 5:1 limit for heavier mobbing is provisional.
const NOVA_STATUS_PER_CDMG = 6;
const MIN_STATUS_PER_CDMG = 5;

// Live Terror Knight damage tests in Fight Arena put 1 percentage point of
// STR Ratio near 8.4 flat CDMG. This is separate from the STR multiplier.
const FIGHT_ARENA_CDMG_PER_RATIO = 8.4;

function statusEstimate(state: CalculatorState) {
	const { raw } = calculateDashboard({
		...state, statsA: makeUiStats({ critical: [100, 0] }), statsB: makeUiStats({ abnormal: [100, 0] })
	});
	const { buffedIncreaseA: crit, buffedIncreaseB: status } = raw;
	const novaScale = (crit.normal + crit.boss) / ((status.normal + status.boss) * NOVA_STATUS_PER_CDMG);
	const mobbingLimit = status.avg > 0 ? crit.avg / (status.avg * MIN_STATUS_PER_CDMG) : 1;
	const scale = Math.min(novaScale, mobbingLimit);
	if (!(scale > 0 && scale < 1)) return;
	return {
		model: mobbingLimit < novaScale ? 'Mobbing (tentative)' : 'Nova', scale,
		statusPerCdmg: status.avg > 0 ? Number((crit.avg / (status.avg * scale)).toFixed(2)) : null
	};
}

function ratioEstimate(state: CalculatorState) {
	const { raw } = calculateDashboard({
		...state,
		statsA: makeUiStats({ critical: [FIGHT_ARENA_CDMG_PER_RATIO, 0] }),
		statsB: makeUiStats({ ratio: [1, 0] })
	});
	const scale = raw.buffedIncreaseA.avg / raw.buffedIncreaseB.avg;
	if (!(scale > 0 && scale < 1)) return;
	return { model: 'Fight Arena', scale, cdmgPerRatio: FIGHT_ARENA_CDMG_PER_RATIO };
}

// Calibrate independently against the buffed build. Neither estimate can
// increase a stat's value if the calculator already puts it below the test rate.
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
