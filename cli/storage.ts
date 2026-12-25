import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { CalculatorState } from '../src/lib/calculator/model.ts';
import type { LastComparison } from './commands.ts';
import type { Stats } from './stats.ts';

export type Loadout = {
	state: CalculatorState;
	slots: Record<string, Stats>;
	focus: 'physical' | 'magical' | null;
	formulaRevision: string;
};

export type Build = {
	name: string;
	current: Loadout;
	history: Loadout[];
	last?: LastComparison;
};

export type Store = { active: string | null; builds: Build[] };

const VERSION = 1;
const HISTORY_LIMIT = 10;

function findBuild(store: Store, name: string) {
	const key = name.trim().toLowerCase();
	return store.builds.find((build) => build.name.toLowerCase() === key);
}

export function getBuild(store: Store, name?: string): Build {
	const selected = name ?? store.active;
	if (!selected) throw new Error('No active build. Import or create a build first.');
	const build = findBuild(store, selected);
	if (!build) throw new Error(`Build "${selected}" not found.`);
	return build;
}

export function addBuild(store: Store, name: string, loadout: Loadout): Build {
	const label = name.trim();
	if (!label) throw new Error('A build name is required.');
	if (findBuild(store, label)) throw new Error(`Build "${label}" already exists.`);
	const build: Build = { name: label, current: structuredClone(loadout), history: [] };
	store.builds.push(build);
	store.active = label;
	return build;
}

export function update(build: Build, next: Loadout): void {
	build.history.push(structuredClone(build.current));
	if (build.history.length > HISTORY_LIMIT) build.history.shift();
	build.current = structuredClone(next);
	delete build.last;
}

export function undo(build: Build): void {
	const previous = build.history.pop();
	if (!previous) throw new Error(`No earlier version of "${build.name}" to restore.`);
	build.current = previous;
	delete build.last;
}

function hasLoadout(value: Loadout) {
	return value?.state?.stats && value.state.settings && value.state.selectedBuffs &&
		value.slots && typeof value.slots === 'object' && !Array.isArray(value.slots) &&
		(value.focus === null || value.focus === 'physical' || value.focus === 'magical') &&
		typeof value.formulaRevision === 'string';
}

async function readStore(file: string): Promise<Store> {
	let text: string;
	try {
		text = await readFile(file, 'utf8');
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { active: null, builds: [] };
		throw error;
	}

	let data: Store & { version: number };
	try {
		data = JSON.parse(text);
	} catch {
		throw new Error(`Invalid JSON in build library at ${file}.`);
	}
	if (data?.version !== VERSION) throw new Error(`Unsupported build library version at ${file}.`);
	const { active, builds } = data;
	if (
		!Array.isArray(builds) ||
		builds.some((build) => typeof build?.name !== 'string' || !build.name.trim() ||
			!hasLoadout(build.current) || !Array.isArray(build.history) || !build.history.every(hasLoadout)) ||
		(active !== null && !builds.some((build) => build.name === active))
	) {
		throw new Error(`Invalid build library at ${file}.`);
	}
	return { active, builds };
}

export async function withStore<T>(write: boolean, run: (store: Store) => Promise<T>): Promise<T> {
	const dataHome = process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share');
	const dir = process.env.LTDC_HOME || join(dataHome, 'lt-damage-calculator');
	const file = join(dir, 'builds.json');
	if (!write) return run(await readStore(file));

	// The exclusive lock doubles as the temporary file. Readers see the old library until rename.
	await mkdir(dir, { recursive: true, mode: 0o700 });
	const lock = `${file}.lock`;
	const handle = await open(lock, 'wx', 0o600).catch((error: NodeJS.ErrnoException) => {
		if (error.code !== 'EEXIST') throw error;
		throw new Error(`Build library busy. Retry after the writer finishes. Lock file: ${lock}`);
	});
	try {
		let result: T;
		try {
			const store = await readStore(file);
			result = await run(store);
			await handle.writeFile(JSON.stringify({ version: VERSION, ...store }, null, 2) + '\n');
			await handle.sync();
		} finally {
			await handle.close();
		}
		await rename(lock, file);
		return result;
	} catch (error) {
		await rm(lock, { force: true });
		throw error;
	}
}
