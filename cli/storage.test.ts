import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { pathToFileURL } from 'node:url';
import { createDefaultState } from '../src/lib/calculator/model.ts';
import { addBuild, getBuild, undo, update, withStore, type Build, type Loadout, type Store } from './storage.ts';

function loadout(): Loadout {
	return { state: createDefaultState(), slots: {}, focus: null, formulaRevision: '2' };
}

async function sandbox(t: TestContext) {
	const root = await mkdtemp(join(tmpdir(), 'ltdc-storage-'));
	const dir = join(root, 'library');
	const previous = process.env.LTDC_HOME;
	process.env.LTDC_HOME = dir;
	t.after(async () => {
		if (previous === undefined) delete process.env.LTDC_HOME;
		else process.env.LTDC_HOME = previous;
		await rm(root, { recursive: true, force: true });
	});
	return { dir, file: join(dir, 'builds.json') };
}

test('the default library follows the CLI checkout regardless of the working directory', async (t) => {
	const { dir } = await sandbox(t);
	const storageFile = join(dir, 'cli', 'storage.ts');
	await mkdir(join(dir, 'cli'), { recursive: true });
	await copyFile(join(import.meta.dirname, 'storage.ts'), storageFile);
	process.env.LTDC_HOME = join(dir, '.ltdc');
	await withStore(true, async (store) => addBuild(store, 'Checkout build', loadout()));
	delete process.env.LTDC_HOME;
	const local: typeof import('./storage.ts') = await import(pathToFileURL(storageFile).href);
	assert.equal(await local.withStore(false, async (store) => store.active), 'Checkout build');
});

test('named builds and the active selection persist across calls', async (t) => {
	const { dir, file } = await sandbox(t);
	assert.deepEqual(await withStore(false, async (store) => store), { active: null, builds: [] });
	assert.equal(existsSync(dir), false);
	await withStore(true, async (store) => {
		addBuild(store, ' Main ', loadout());
		addBuild(store, 'Alt', { ...loadout(), focus: 'magical' });
	});
	await withStore(false, async (store) => {
		assert.equal(getBuild(store).name, 'Alt');
		assert.equal(getBuild(store).current.focus, 'magical');
		assert.equal(getBuild(store, 'MAIN').name, 'Main');
		assert.throws(() => addBuild(store, ' alt ', loadout()), /already exists/);
		assert.throws(() => getBuild(store, 'Missing'), /not found/);
	});
	if (process.platform !== 'win32') {
		assert.equal((await stat(dir)).mode & 0o077, 0);
		assert.equal((await stat(file)).mode & 0o077, 0);
	}
});

test('readers see the prior state during a write and failed writes leave it intact', async (t) => {
	const { dir, file } = await sandbox(t);
	await withStore(true, async (store) => addBuild(store, 'Main', loadout()));
	const before = await readFile(file, 'utf8');
	await assert.rejects(withStore(true, async (store) => {
		addBuild(store, 'Pending', loadout());
		assert.equal(await withStore(false, async (other) => other.active), 'Main');
		await assert.rejects(withStore(true, async () => assert.fail('second writer ran')), /busy/);
		throw new Error('cancel');
	}), /cancel/);
	assert.equal(await readFile(file, 'utf8'), before);
	assert.deepEqual(await readdir(dir), ['builds.json']);
	await withStore(true, async (store) => addBuild(store, 'Alt', loadout()));
	assert.equal(await withStore(false, async (store) => store.active), 'Alt');
});

test('invalid or newer data cannot be silently overwritten', async (t) => {
	const { file } = await sandbox(t);
	await withStore(true, async (store) => addBuild(store, 'Main', loadout()));
	for (const data of ['{', '{"version":2}', '{"version":1,"builds":false}']) {
		await writeFile(file, data);
		await assert.rejects(withStore(true, async (store) => addBuild(store, 'Alt', loadout())), /library/);
		assert.equal(await readFile(file, 'utf8'), data);
	}
});

test('undo restores gear, focus, and formula revision and discards stale comparisons', async (t) => {
	await sandbox(t);
	const original = loadout();
	original.slots.ring = { critical: [50, 0] };
	const comparison: Build['last'] = {
		id: '1', formulaRevision: '2', options: { A: { attack: [100, 0] } }, context: {}
	};
	await withStore(true, async (store) => {
		const build = addBuild(store, 'Main', original);
		build.last = comparison;
		update(build, { ...loadout(), focus: 'physical', formulaRevision: '3' });
		assert.equal(build.last, undefined);
		build.last = comparison;
	});
	await withStore(true, async (store) => {
		const build = getBuild(store);
		assert.deepEqual(build.last, comparison);
		undo(build);
		assert.equal(build.last, undefined);
	});
	assert.deepEqual(await withStore(false, async (store) => getBuild(store).current), original);
});

test('undo is local to each build and retains a bounded history', () => {
	const store: Store = { active: null, builds: [] };
	const main = addBuild(store, 'Main', loadout());
	const alt = addBuild(store, 'Alt', loadout());
	for (let n = 1; n <= 12; n++) {
		const next = loadout();
		next.state.stats.attack[0] = String(n);
		update(main, next);
	}
	assert.equal(main.history.length, 10);
	assert.throws(() => undo(alt), /No earlier version/);
	for (let n = 0; n < 10; n++) undo(main);
	assert.equal(main.current.state.stats.attack[0], '2');
	assert.throws(() => undo(main), /No earlier version/);
});
