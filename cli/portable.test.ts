import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import {
	addLocalBuild,
	createLocalBuildLibrary,
	getActiveLocalBuild,
	parseLocalBuildBackup,
	serializeLocalBuildBackup
} from '../src/lib/calculator/local-build-library.ts';
import { clearUiStats, createDefaultState, serializeState } from '../src/lib/calculator/model.ts';
import {
	createSnapshotEnvelope,
	decodeSnapshotHash,
	encodeSnapshotHash,
	SNAPSHOT_CALCULATOR_VERSION,
	SNAPSHOT_FORMULA_VERSION
} from '../src/lib/calculator/snapshot-codec.ts';
import { backup, importBuild, snapshot } from './portable.ts';

function example() {
	const state = createDefaultState();
	state.stats.attack = ['58000', '320'];
	state.statsA.critical[0] = '50';
	state.statsB.attack[1] = '5';
	return state;
}

test('shares current alternatives in a site link but imports only its baseline', async () => {
	const state = example();
	const url = await snapshot('Alt', state, 'https://example.test/calc#previous');
	assert.ok(url.startsWith('https://example.test/calc#snapshot='));
	assert.deepEqual((await decodeSnapshotHash(url)).envelope.state, state);
	const imported = await importBuild(url);
	assert.deepEqual(imported, {
		name: 'Alt',
		state: { ...state, statsA: clearUiStats(), statsB: clearUiStats() },
		formulaRevision: String(SNAPSHOT_FORMULA_VERSION),
		warnings: []
	});
	const hash = await snapshot('Alt', state);
	assert.ok(hash.startsWith('#snapshot='));
	assert.deepEqual(await importBuild(hash), imported);
	await assert.rejects(snapshot('Alt', state, 'file:///tmp'), /HTTP/);
});

test('uses site compatibility checks and keeps the original formula revision', async () => {
	const envelope = createSnapshotEnvelope({ title: 'Before', state: example() });
	envelope.formulaRevision = '1';
	const imported = await importBuild(await encodeSnapshotHash(envelope));
	assert.equal(imported.formulaRevision, '1');
	assert.match(imported.warnings.join(' '), /older formula/);
	envelope.stateVersion = SNAPSHOT_CALCULATOR_VERSION + 1;
	await assert.rejects(importBuild(await encodeSnapshotHash(envelope)), /newer calculator/);
	await assert.rejects(importBuild('#snapshot=v999.abc'), /newer version/);
});

test('backs up one build and imports the selected or active build without live data', async () => {
	const state = example();
	const exported = parseLocalBuildBackup(backup('Primary', state)).library;
	assert.deepEqual(getActiveLocalBuild(exported).state, state);
	const library = addLocalBuild(createLocalBuildLibrary({ name: 'Primary', state }), { name: 'Alt' });
	const data = JSON.parse(serializeLocalBuildBackup(library));
	data.library.builds[0].liveShare = { publicSlug: 'x', editSecret: 'secret', revision: 1 };
	const text = JSON.stringify(data);
	assert.equal((await importBuild(text)).name, 'Alt');
	const primary = await importBuild(text, 'primary');
	assert.deepEqual(primary.state.stats, state.stats);
	assert.deepEqual(primary.state.statsA, clearUiStats());
	assert.ok(!JSON.stringify(primary).includes('secret'));
	await assert.rejects(importBuild(text, 'Unknown'), /unique build name/);
});

test('accepts legacy states and rejects malformed or missing JSON baselines', async () => {
	const state = example();
	for (const text of [serializeState(state), JSON.stringify(state)]) {
		assert.deepEqual((await importBuild(text)).state.stats, state.stats);
	}
	await assert.rejects(importBuild(JSON.stringify({ version: 9, state })), /version/);
	await assert.rejects(importBuild(JSON.stringify({ ...state, stats: {} })), /base stats/);
	await assert.rejects(importBuild('https://example.test/#live=abc'), /snapshot/);
	const data = JSON.parse(backup('Primary', state));
	data.library.builds[0].state = {};
	await assert.rejects(importBuild(JSON.stringify(data)), /complete calculator/);
	data.library.builds = [];
	await assert.rejects(importBuild(JSON.stringify(data)), /complete calculator/);
});

test('a compressed snapshot without actual stats cannot silently become the demo', async () => {
	const original = createSnapshotEnvelope({ title: 'Bad', state: example() });
	for (const state of [null, {}, { ...original.state, stats: {} }]) {
		const json = JSON.stringify({ ...original, state });
		const link = '#snapshot=v1.' + gzipSync(json).toString('base64url');
		await assert.rejects(importBuild(link), /complete calculator|base stats/);
	}
});
