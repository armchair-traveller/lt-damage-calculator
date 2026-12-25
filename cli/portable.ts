import { gunzipSync } from 'node:zlib';
import { defaultSettings } from '../src/lib/calculator/defaults.js';
import {
	createLocalBuildLibrary,
	DEFAULT_LOCAL_BUILD_NAME,
	getActiveLocalBuild,
	LOCAL_BUILD_BACKUP_FORMAT,
	parseLegacyCalculatorStateBackup,
	parseLocalBuildBackup,
	serializeLocalBuildBackup
} from '../src/lib/calculator/local-build-library.ts';
import {
	clearUiStats,
	isTargetKey,
	STAT_KEYS,
	type CalculatorState
} from '../src/lib/calculator/model.ts';
import {
	createSnapshotEnvelope,
	decodeSnapshotHash,
	encodeSnapshotHash,
	isSnapshotHash,
	SNAPSHOT_FORMULA_VERSION,
	SNAPSHOT_MAX_DECODED_BYTES
} from '../src/lib/calculator/snapshot-codec.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Site migrations may fill missing sections with example values. Check the
// chosen JSON record before accepting any normalized stats as a real build.
function requireBaseline(raw: unknown) {
	if (!isRecord(raw) || !isRecord(raw.stats) || !isRecord(raw.settings) ||
		!isTargetKey(raw.settings.target) || !isRecord(raw.selectedBuffs)) {
		throw new Error('Expected a complete calculator build with stats, settings and buffs.');
	}
	for (const key of Object.keys(defaultSettings)) {
		if (key === 'target') continue;
		const value = raw.settings[key];
		if ((typeof value !== 'string' && typeof value !== 'number') ||
			String(value).trim() === '' || !Number.isFinite(Number(value))) {
			throw new Error(`Missing or malformed calculator setting "${key}".`);
		}
	}
	for (const key of STAT_KEYS) {
		const pair = raw.stats[key];
		if (!Array.isArray(pair) || pair.length !== 2 ||
			!pair.every(value => typeof value === 'string' || typeof value === 'number')) {
			throw new Error(`Missing or malformed base stats for ${key}.`);
		}
	}
}

function baseline(name: string, state: CalculatorState,
	formulaRevision = String(SNAPSHOT_FORMULA_VERSION), warnings: string[] = []) {
	return {
		name,
		state: { ...state, statsA: clearUiStats(), statsB: clearUiStats() },
		formulaRevision,
		warnings
	};
}

export async function importBuild(text: string, sourceName?: string) {
	text = text.trim();
	if (!text.startsWith('{') && isSnapshotHash(text)) {
		if (sourceName !== undefined) throw new Error('Only a library backup supports build selection.');
		const { envelope, compatibility } = await decodeSnapshotHash(text);
		if (!compatibility.canLoadState) throw new Error(compatibility.warnings.join(' '));
		// The shared codec has checked bounds and compatibility, but its normalizer
		// can silently substitute example values. Require the raw v1 inputs, too.
		const fragment = text.slice(text.indexOf('#') + 1);
		const compressed = Buffer.from(fragment.slice(fragment.indexOf('.') + 1), 'base64url');
		const raw = gunzipSync(compressed, { maxOutputLength: SNAPSHOT_MAX_DECODED_BYTES });
		requireBaseline(JSON.parse(raw.toString('utf8')).state);
		return baseline(envelope.title, envelope.state, envelope.formulaRevision, compatibility.warnings);
	}

	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new Error('Expected a #snapshot link or calculator backup JSON.');
	}
	if (isRecord(raw) && raw.format === LOCAL_BUILD_BACKUP_FORMAT) {
		const { library } = parseLocalBuildBackup(text);
		const matches = sourceName === undefined
			? [getActiveLocalBuild(library)]
			: library.builds.filter(b => b.name.toLowerCase() === sourceName.trim().toLowerCase());
		if (matches.length !== 1) {
			throw new Error('Select a unique build name from the backup or use its active build.');
		}
		const [selected] = matches;
		const index = library.builds.indexOf(selected);
		const builds = isRecord(raw.library) ? raw.library.builds : null;
		requireBaseline(Array.isArray(builds) ? builds[index]?.state : undefined);
		return baseline(selected.name, selected.state);
	}
	if (sourceName !== undefined) throw new Error('Only a library backup supports build selection.');
	const state = parseLegacyCalculatorStateBackup(text);
	requireBaseline(isRecord(raw) && 'state' in raw ? raw.state : raw);
	return baseline(DEFAULT_LOCAL_BUILD_NAME, state);
}

export async function snapshot(name: string, state: CalculatorState, baseUrl?: string) {
	const hash = await encodeSnapshotHash(createSnapshotEnvelope({ title: name, state }));
	if (baseUrl === undefined) return hash;
	const url = new URL(baseUrl);
	if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
		throw new Error('Use an HTTP or HTTPS calculator URL without credentials.');
	}
	url.hash = hash;
	return url.href;
}

export function backup(name: string, state: CalculatorState) {
	return serializeLocalBuildBackup(createLocalBuildLibrary({ name, state }));
}
