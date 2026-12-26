import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import {
	calculateDashboard, CLASS_PRESETS, createDefaultState, serializeState, toNumericStats
} from '../src/lib/calculator/model.ts';
import { createSnapshotEnvelope, decodeSnapshotHash, encodeSnapshotHash } from '../src/lib/calculator/snapshot-codec.ts';

function sandbox(t: TestContext) {
	const home = mkdtempSync(join(tmpdir(), 'lt-cli-'));
	t.after(() => rmSync(home, { recursive: true, force: true }));
	function run(args: string[], input = '', success = true) {
		const result = spawnSync(process.execPath, [join(import.meta.dirname, '../lt'), ...args], {
			input, encoding: 'utf8', env: { ...process.env, LTDC_HOME: home, LTDC_SITE_URL: '' }
		});
		if (!success) {
			assert.equal(result.status, 1, result.stdout);
			assert.equal(result.stdout, '');
			return JSON.parse(result.stderr).error as string;
		}
		assert.equal(result.status, 0, result.stderr);
		return result.stdout.trim();
	}
	function invoke(...args: string[]) {
		return JSON.parse(run(args));
	}
	function seed() {
		return JSON.parse(run(['import', '-', '--name', 'Main'], serializeState(createDefaultState())));
	}
	return { home, run, invoke, seed };
}

test('examples are isolated, and a partial crop cannot seed an invented build', (t) => {
	const { home, invoke, run } = sandbox(t);
	assert.deepEqual(invoke('list'), { active: null, builds: [] });
	assert.equal(invoke('compare', '--demo', '{"options":{"a":{"cdmg":50}}}').build, 'Demo');
	assert.ok(!existsSync(join(home, 'builds.json')));
	assert.match(run(['show'], '', false), /No active build/);
	assert.match(run(['create', '{"name":"Main","stats":{"cdmg":5000}}'], '', false), /Missing/);
	const data = { name: 'Sheet', stats: toNumericStats(createDefaultState().stats),
		focus: 'magical', class: 'Archmage', settings: { target: '7k' } };
	const result = JSON.parse(run(['create', '-'], JSON.stringify(data)));
	assert.equal(result.focus, 'magical');
	assert.equal(result.settings.target, '7k');
	assert.equal(result.settings.aF, CLASS_PRESETS.Archmage.aF);
	assert.equal(result.buffs.Minimal.Food, 'None');
	assert.deepEqual(invoke('list'), { active: 'Sheet', builds: ['Sheet'] });
});

test('reruns keep original labels, validate IDs and never persist hypothetical overrides', (t) => {
	const { run, invoke, seed } = sandbox(t);
	const original = seed();
	const first = invoke('compare', '{"options":{"A":{"cdmg":50},"B":{"atk":"5%"}}}');
	assert.deepEqual(first.winners.avg, ['A']);
	const next = invoke('rerun', JSON.stringify({ id: first.comparison.id, options: { B: { atk: '6%' } },
		settings: { bossWeight: 1 }, buffs: 'none' }));
	assert.equal(next.bossWeight, 1);
	assert.deepEqual(next.winners.avg, ['B']);
	assert.deepEqual(invoke('last'), next);
	assert.match(run(['equip', first.comparison.id, 'B'], '', false), /changed/);
	assert.deepEqual(invoke('show').stats, original.stats);
	invoke('equip', next.comparison.id, 'B');
	const equipped = invoke('show');
	assert.deepEqual(equipped.settings, original.settings);
	assert.deepEqual(equipped.buffs, original.buffs);
	assert.equal(equipped.stats.attack[1], '380');
	assert.match(run(['equip', next.comparison.id, 'B'], '', false), /No comparison/);
	assert.deepEqual(invoke('undo'), original);
});

test('slot replacements subtract the worn piece, survive restart and undo together', (t) => {
	const { run, invoke, seed } = sandbox(t);
	const original = seed();
	const input = '{"slot":"Gloves","options":{"new":{"cdmg":120,"atk":"4%"}}}';
	assert.match(run(['compare', input], '', false), /No equipped/);
	const saved = invoke('update', '{"slots":{"gloves":{"cdmg":60,"atk":"3%"}}}');
	assert.deepEqual(saved.stats, original.stats);
	const check = invoke('compare', input);
	const same = invoke('compare', '{"options":{"net":{"cdmg":60,"atk":"1%"}}}');
	assert.deepEqual(check.ranking[0].gainPct, same.ranking[0].gainPct);
	const { comparison } = invoke('compare', input);
	invoke('equip', comparison.id, 'new');
	const equipped = invoke('show');
	assert.equal(equipped.stats.critical[0], '8893.8');
	assert.equal(equipped.stats.attack[1], '375');
	assert.deepEqual(equipped.slots.gloves, { critical: [120, 0], attack: [0, 4] });
	assert.deepEqual(invoke('undo'), saved);
});

test('Terror Knight scores net status at the Nova rate but keeps the full item and sheet', async (t) => {
	const { invoke, run, seed } = sandbox(t);
	seed();
	const original = invoke('update', '{"class":"Terror Knight","slots":{"ring":{"status":30}}}');
	const choice = invoke('compare', JSON.stringify({
		slot: 'ring', options: { status: { 'Status Effect Damage': 90 }, crit: { status: 30, cdmg: 10 } }
	}));
	assert.equal(choice.statusEstimate.statusPerCdmg, 6);
	assert.deepEqual(choice.winners, { avg: ['status', 'crit'], normal: ['status'], boss: ['crit'] });
	const row = choice.ranking.find((option: { label: string }) => option.label === 'status');
	assert.equal(row.gainPct.boss, 0);
	assert.deepEqual(invoke('last'), choice);
	const { envelope: { state } } = await decodeSnapshotHash(run(['snapshot', '{"last":true}']));
	assert.deepEqual(toNumericStats(state.statsA).abnormal, [60, 0]);

	const other = invoke('rerun', '{"class":"Archmage"}');
	assert.equal(other.statusEstimate, undefined);
	assert.deepEqual(other.winners.avg, ['status']);
	const back = invoke('rerun', '{"class":"Terror Knight","settings":{"bossWeight":1}}');
	assert.deepEqual(back.winners.avg, ['crit']);
	invoke('equip', back.comparison.id, 'status');
	const equipped = invoke('show');
	assert.deepEqual(equipped.slots.ring, { abnormal: [90, 0] });
	assert.equal(Number(equipped.stats.abnormal[0]), Number(original.stats.abnormal[0]) + 60);
	assert.equal(Math.round(equipped.damage.avg), row.avgDamage);
	assert.deepEqual(equipped.stats.critical, original.stats.critical);
	assert.deepEqual(equipped.settings, original.settings);
});

test('TK ranks a STR Ratio swap using Fight Arena and equips the actual points', async (t) => {
	const { invoke, run, seed } = sandbox(t);
	seed();
	const original = invoke('update', '{"class":"Terror Knight","slots":{"ring":{"ratio":2}}}');
	const choice = invoke('compare', JSON.stringify({
		slot: 'ring', options: { ratio: { 'STR Ratio': '3%' }, crit: { ratio: 2, cdmg: 10 } }
	}));
	assert.equal(choice.ratioEstimate.cdmgPerRatio, 8.4);
	assert.equal(choice.statusEstimate, undefined);
	assert.deepEqual(choice.winners.avg, ['crit']);
	assert.deepEqual(invoke('last'), choice);
	const { envelope: { state } } = await decodeSnapshotHash(run(['snapshot', '{"last":true}']));
	assert.deepEqual(toNumericStats(state.statsA).ratio, [1, 0]);
	const other = invoke('rerun', '{"class":"Archmage"}');
	assert.equal(other.ratioEstimate, undefined);
	assert.deepEqual(other.winners.avg, ['ratio']);
	const back = invoke('rerun', '{"class":"Terror Knight"}');
	assert.deepEqual(back.winners.avg, ['crit']);
	invoke('equip', back.comparison.id, 'ratio');
	const equipped = invoke('show');
	assert.deepEqual(equipped.slots.ring, { ratio: [3, 0] });
	assert.equal(Number(equipped.stats.ratio[0]), Number(original.stats.ratio[0]) + 1);
	assert.equal(Math.round(equipped.damage.avg), choice.ranking[1].avgDamage);
	assert.deepEqual(equipped.stats.critical, original.stats.critical);
});

test('site comparison snapshots carry net deltas and context, import discards scratch', async (t) => {
	const { run, invoke, seed } = sandbox(t);
	const original = seed();
	invoke('compare', JSON.stringify({
		current: { cdmg: 50 }, options: { A: { cdmg: 60 }, B: { atk: '5%' }, C: { cdmg: 90 } },
		settings: { target: 'soft' }, buffs: { Minimal: { Food: 'Fried Eel', single: { Richiring: false } } }
	}));
	assert.match(run(['snapshot', '{"last":true}'], '', false), /one or two/);
	const link = run(['snapshot', '{"url":"https://example.org/","labels":["B","C"]}']);
	assert.ok(link.startsWith('https://example.org/#snapshot='));
	const { envelope: { state } } = await decodeSnapshotHash(link);
	assert.deepEqual(toNumericStats(state.statsA).critical, [-50, 0]);
	assert.deepEqual(toNumericStats(state.statsA).attack, [0, 5]);
	assert.deepEqual(toNumericStats(state.statsB).critical, [40, 0]);
	assert.equal(state.selectedBuffs.Minimal.Food, 'Fried Eel');
	assert.equal(state.settings.target, 'soft');
	const imported = invoke('import', link, '--name', 'Test');
	assert.equal(imported.lastId, undefined);
	assert.deepEqual(imported.stats, original.stats);
	assert.equal(imported.settings.target, 'soft');
	assert.equal(invoke('show', '--build', 'main').settings.target, 'sLv5');
	assert.equal(invoke('list').active, 'Test');
});

test('sparse totals, buffs, equivalences and independent build histories', (t) => {
	const { run, invoke, seed } = sandbox(t);
	const original = seed();
	const predicted = invoke('compare', '{"totals":{"after":{"atk":60000}}}');
	const updated = invoke('update', '{"stats":{"atk":60000}}');
	assert.deepEqual(updated.stats.attack, ['60000', original.stats.attack[1]]);
	assert.equal(Math.round(updated.damage.avg), predicted.ranking[0].avgDamage);
	assert.equal(updated.lastId, undefined);
	for (const input of [
		{ settings: { bossWeight: 100 } }, { buffs: { Minimal: { Food: 'bad' } } },
		{ stats: { attack: 'not visible' } }, { delta: { level: 2 } }, { class: 'unknown' }
	]) {
		run(['update', JSON.stringify(input)], '', false);
	}
	assert.deepEqual(invoke('show'), updated);
	invoke('copy', 'Other');
	invoke('update', '{"delta":{"cdmg":10},"buffs":["Minimal","Midterm","Maxed"]}');
	assert.equal(invoke('show').buffs.Maxed.single['Excellent Luck'], true);
	invoke('use', 'main');
	assert.deepEqual(invoke('undo'), original);
	assert.equal(invoke('show', '--build', 'Other').undoCount, 1);
	assert.deepEqual(invoke('equiv', '{"cdmg":100}').equivalents.attack, ['252.17', '10.20%']);
	assert.deepEqual(invoke('equiv', '{"delta":{"cdmg":100}}'), invoke('equiv', '{"cdmg":"100%"}'));
	assert.deepEqual(original.damage, calculateDashboard(createDefaultState()).raw.buffed);
});

test('partial reruns preserve temporary buffs and let a new class replace old factors', async (t) => {
	const { run, invoke, seed } = sandbox(t);
	const original = seed();
	invoke('compare', '{"options":{"A":{"cdmg":10}},"buffs":"none","settings":{"aF":10,"bossWeight":1}}');
	const next = invoke('rerun', '{"class":"Archmage","buffs":{"Minimal":{"single":{"Richiring":true}}}}');
	assert.equal(next.class, 'Archmage');
	assert.equal(next.bossWeight, 1);
	const { envelope: { state } } = await decodeSnapshotHash(run(['snapshot', '{"last":true}']));
	assert.equal(state.settings.aF, CLASS_PRESETS.Archmage.aF);
	assert.equal(state.selectedBuffs.Minimal.Food, 'None');
	assert.equal((state.selectedBuffs.Minimal.single as Record<string, boolean>).Richiring, true);
	assert.deepEqual(invoke('show').buffs, original.buffs);
});

test('older snapshots warn about recalculation without changing their stats', async (t) => {
	const { invoke } = sandbox(t);
	const original = createDefaultState();
	const envelope = createSnapshotEnvelope({ title: 'Older', state: original });
	envelope.formulaRevision = '1';
	const result = invoke('import', await encodeSnapshotHash(envelope));
	assert.match(result.warnings.join(' '), /formula/i);
	assert.deepEqual(result.stats, original.stats);
	const next = invoke('compare', '{"options":{"A":{"cdmg":10}}}');
	assert.match(next.warnings.join(' '), /formula 1/);
});
