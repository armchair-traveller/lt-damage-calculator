import {
	PERCENTLESS_STATS, STAT_KEYS, STAT_LABELS, type StatKey
} from '../src/lib/calculator/model.ts';

const aliases = new Map<string, StatKey>([
	['str', 'strength'], ['int', 'strength'], ['magic', 'strength'],
	['atk', 'attack'], ['intensity', 'attack'],
	['strratio', 'ratio'], ['strengthratio', 'ratio'], ['strength/magicratio', 'ratio'],
	[normalizeKey('cdmg'), 'critical'], ['crit', 'critical'], ['critdamage', 'critical'],
	['min', 'minimum'], ['mindamage', 'minimum'], ['max', 'maximum'], ['maxdamage', 'maximum'],
	['normaladd', 'normalAdded'], ['normaladdeddamage', 'normalAdded'],
	['bossadd', 'bossAdded'], ['bossaddeddamage', 'bossAdded'],
	['normaldamageamplification', 'normalAmp'], ['bossdamageamplification', 'bossAmp'],
	['backattackdamage', 'back'], ['status', 'abnormal'], ['statuseffectdamage', 'abnormal']
]);

function normalizeKey(name: string) {
	return name.toLowerCase().replace(/[\s_.]/g, '').replace(/dmg$/, 'damage');
}

for (const key of STAT_KEYS) {
	aliases.set(normalizeKey(key), key);
	aliases.set(normalizeKey(STAT_LABELS[key]), key);
}

type Field = [number?, number?];
type RollKey = StatKey | 'minMax';
const pointStats = new Set<RollKey>(['critical', 'minimum', 'maximum', 'minMax']);

function parseLine(name: string, value: unknown): [RollKey, Field] {
	// Rank/level is metadata, except for the mislabelled Lv. 1–5 Dual Static options.
	const text = name.trim().replace(/^\[(?:\d+|common)\]\s*/i, '');
	const levelledStatic = /^lv\.?\s*[1-5]\s+dual\s+static\s+(?:damage|dmg)/i.test(text);
	const label = text.replace(/^lv\.?\s*\d+\s+/i, '').replace(/%$/, '');
	const prefix = /^(?:dual|physical\/magic(?:al)?|physical|magical)/;
	const base = normalizeKey(label).replace(prefix, '');
	const final = base.startsWith('final');
	const stat = final ? base.slice(5).replace(prefix, '') : base;
	const key = /^(?:damage|min\/?max(?:damage)?|minimum\/maximumdamage)$/.test(stat)
		? 'minMax' : aliases.get(stat);
	if (!key || (final && !pointStats.has(key) && key !== 'static')) {
		throw new Error(`Unknown stat "${name}". Valid stats: ${STAT_KEYS.join(', ')}.`);
	}

	const single = key !== 'minMax' && PERCENTLESS_STATS.has(key);
	if (Array.isArray(value)) {
		if (final || value.length !== 2 || !Number.isFinite(value[0]) || !Number.isFinite(value[1])) {
			throw new Error(`Use "${key}" with two finite numbers [flat, percent] or a single Final value.`);
		}
		if (single && value[1] !== 0) {
			throw new Error(`${key} has no percent multiplier.`);
		}
		return [key, [value[0], value[1]]];
	}

	const numberText = typeof value === 'string' ? value.trim() : '';
	const match = /^([+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+))\s*(%)?$/.exec(numberText);
	const amount = typeof value === 'number' ? value : match ? Number(match[1].replaceAll(',', '')) : NaN;
	if (!Number.isFinite(amount)) throw new Error(`Invalid ${key}. Expected a number, "5%" or [flat, percent].`);
	const percentSign = match?.[2] || text.endsWith('%');
	// Ordinary crit/min/max rolls are percentage *points* even when the label
	// prints %. Only Final rolls alter their multipliers. See docs/cli.md.
	const multiplier = final || (percentSign && !pointStats.has(key) && !single && !levelledStatic);
	return [key, multiplier ? [undefined, amount] : [amount]];
}

// Omitted fields mean zero in a bonus but "unchanged" on the character sheet.
export function parseFields(input: unknown, totals = false) {
	if (!input || typeof input !== 'object' || Array.isArray(input) || !Object.keys(input).length) {
		throw new Error('Expected a nonempty object of stats.');
	}
	const fields = new Map<StatKey, Field>();
	let both: Field = [];
	for (const [name, value] of Object.entries(input)) {
		const [key, [flat, percent]] = parseLine(name, value);
		const [oldFlat, oldPercent] = key === 'minMax' ? both : fields.get(key) ?? [];
		if ((oldFlat !== undefined && flat !== undefined) || (oldPercent !== undefined && percent !== undefined)) {
			throw new Error(`Duplicate stat "${key}".`);
		}
		const pair: Field = [flat ?? oldFlat, percent ?? oldPercent];
		if (key === 'minMax') {
			if (totals) throw new Error('Enter minimum and maximum totals separately.');
			both = pair;
		} else fields.set(key, pair);
	}
	if (both.length) {
		for (const key of ['minimum', 'maximum'] as const) {
			const [flat = 0, percent = 0] = fields.get(key) ?? [];
			fields.set(key, [flat + (both[0] ?? 0), percent + (both[1] ?? 0)]);
		}
	}
	return fields;
}
