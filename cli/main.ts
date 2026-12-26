import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
	buildSnapshot, editLoadout, emptyLoadout, equip, equivalence, report, runComparison, show
} from './commands.ts';
import { catalog, nameOf, record } from './context.ts';
import { backup, importBuild } from './portable.ts';
import { addBuild, getBuild, undo, update, withStore, type Store } from './storage.ts';

const help = `LaTale damage calculator • Node 24
  ./lt import 'SNAPSHOT_URL' [--name Main]       or ./lt import - [--from NAME] < backup.json
  ./lt create '{"name":"Main","stats":{...}}'   complete displayed stats, see ./lt catalog
  ./lt list | use NAME | copy NEW_NAME | show | catalog
  ./lt compare '{"options":{"A":{"cdmg":50},"B":{"atk":"5%"}}}'
  ./lt compare '{"options":{"A":{"Critical Damage":"50%"},"B":{"Final CDMG":"1%"}}}'
  ./lt compare '{"slot":"gloves","current":{"atk":10},"options":{"new":{"atk":15}}}'
  ./lt compare '{"totals":{"after":{"atk":60000}}}'
  ./lt rerun '{"options":{"B":{"atk":"6%"}},"settings":{"bossWeight":1}}'
  ./lt last | equip COMPARISON_ID LABEL | undo
  ./lt equiv '{"cdmg":100}'                      or {"percent":1} or {"delta":{"atk":50}}
  ./lt update '{"stats":{"atk":58140}}'         patch displayed totals
  ./lt update '{"delta":{"atk":50}}'            apply a signed bonus
  ./lt update '{"slots":{"gloves":{"atk":10}}}' remember already-equipped gear
  ./lt backup | snapshot [ '{"last":true,"url":"https://example.org/"}' ]

Pass JSON in one argument or use - to read stdin. --build NAME selects a saved build.
--demo runs show, compare, equiv, snapshot or backup on unsaved example data.
Each compare or rerun replaces the build's last comparison. Only equip or update
changes the saved stats. Gains are percentages relative to the buffed build.
CDMG, min and max use flat points even with %. Prefix Final for a multiplier.
Damage and Dual Damage add to both min and max. Static % normally multiplies.
Terror Knight only: live tests value 6 Status at 1 flat CDMG (Nova, 50/50)
and 1% STR Ratio at 8.4 flat CDMG (Fight Arena). The site uses its base formula.
Use [flat,percent] for explicit components. See docs/cli.md for examples.`;

function parseInput(text: string) {
	try {
		return record(JSON.parse(text), 'input');
	} catch (error) {
		if (error instanceof SyntaxError) throw new Error('Invalid JSON. Run ./lt help for examples.');
		throw error;
	}
}

async function main() {
	const { values, positionals: [command, ...args] } = parseArgs({
		options: {
			help: { type: 'boolean', short: 'h' },
			demo: { type: 'boolean' }, build: { type: 'string' },
			from: { type: 'string' }, name: { type: 'string' }
		}, allowPositionals: true
	});
	if (values.help || !command || command === 'help') return help;
	const noArgs = ['list', 'catalog', 'show', 'last', 'undo', 'backup'];
	const optional = ['snapshot', 'equiv', 'rerun'];
	const required = ['import', 'create', 'use', 'copy', 'update', 'compare'];
	if (![...noArgs, ...optional, ...required, 'equip'].includes(command)) {
		throw new Error(`Unknown command "${command}". Run ./lt help.`);
	}
	const count = command === 'equip' ? 2 : noArgs.includes(command) ? 0 : 1;
	if (args.length > count || (args.length < count && !optional.includes(command))) {
		throw new Error(`Unexpected arguments for ${command}. Run ./lt help.`);
	}
	if (command !== 'import' && (values.from !== undefined || values.name !== undefined)) {
		throw new Error('Only import accepts --from and --name.');
	}
	if (values.build !== undefined && (values.demo || ['list', 'catalog', 'import', 'create', 'use'].includes(command))) {
		throw new Error('Cannot select --build here.');
	}
	if (values.demo && !['show', 'compare', 'equiv', 'snapshot', 'backup'].includes(command)) {
		throw new Error('Demo mode only supports show, compare, equiv, snapshot and backup.');
	}
	if (command === 'catalog') return catalog();
	const data = args[0] === '-' ? readFileSync(0, 'utf8') : args[0];
	const input = () => parseInput(data ?? '{}');

	async function run(store: Store) {
		switch (command) {
			case 'list':
				return { active: store.active, builds: store.builds.map((b) => b.name) };
			case 'import': {
				const { name, state, formulaRevision, warnings } = await importBuild(data, values.from);
				const build = addBuild(store, nameOf(values.name ?? name, 'build name'),
					{ state, formulaRevision, focus: null, slots: {} });
				return show(build, warnings);
			}
			case 'create': {
				const { name, ...fields } = input();
				return show(addBuild(store, nameOf(name, 'build name'), editLoadout(emptyLoadout(), fields, true)));
			}
			case 'use':
				store.active = getBuild(store, data).name;
				return { active: store.active };
		}
		const build = getBuild(store, values.build);
		switch (command) {
			case 'copy': return show(addBuild(store, nameOf(data, 'build name'), build.current));
			case 'show': return show(build);
			case 'update':
				update(build, editLoadout(build.current, input()));
				return show(build);
			case 'undo':
				undo(build);
				return show(build);
			case 'compare': return runComparison(build, input());
			case 'rerun': return runComparison(build, input(), true);
			case 'last': return report(build);
			case 'equip': return equip(build, data, args[1]);
			case 'equiv': return equivalence(build, input());
			case 'snapshot': return buildSnapshot(build, input());
			case 'backup': return backup(build.name, build.current.state);
		}
	}

	if (values.demo) {
		const store: Store = { active: null, builds: [] };
		addBuild(store, 'Demo', emptyLoadout());
		return run(store);
	}
	const readOnly = ['list', 'show', 'last', 'equiv', 'snapshot', 'backup'];
	return withStore(!readOnly.includes(command), run);
}

try {
	const result = await main();
	console.log(typeof result === 'string' ? result : JSON.stringify(result));
} catch (error) {
	console.error(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
	process.exitCode = 1;
}
