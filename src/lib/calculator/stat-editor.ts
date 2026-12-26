import { PERCENTLESS_STATS, STAT_LABELS, type StatKey } from './model.ts';
import type { WorkbenchPanelId } from './workbench-impact.ts';

export type StatField = { panelId: WorkbenchPanelId; key: StatKey; index: 0 | 1 };

export function statInputId(panelId: WorkbenchPanelId, key: StatKey, index: 0 | 1) {
	return `${panelId}-${key}-${index === 0 ? 'flat' : 'percent'}`;
}

export function neighborId(field: StatField, visible: StatKey[], direction: 1 | -1) {
	const { panelId, key, index } = field;
	const column = index === 0 ? visible : visible.filter((stat) => !PERCENTLESS_STATS.has(stat));
	const position = column.indexOf(key);
	const next = column[position + direction];
	return position >= 0 && next ? statInputId(panelId, next, index) : undefined;
}

// Keep the same search terms when changing between physical and magical classes.
const aliases: Partial<Record<StatKey, string>> = {
	strength: 'str mag',
	attack: 'atk',
	critical: 'cdmg crit dmg',
	minimum: 'min dmg',
	maximum: 'max dmg',
	static: 'static dmg',
	normalAdded: 'normal add dmg',
	bossAdded: 'boss add dmg',
	normalAmp: 'normal amplification',
	bossAmp: 'boss amplification',
	ratio: 'str ratio magic ratio',
	back: 'back atk',
	melee: 'melee dmg',
	abnormal: 'abnormal dmg'
};

export function statMatches(key: StatKey, group: string, query: string) {
	if (!query) return true;
	const text = `${STAT_LABELS[key]} ${group} ${aliases[key] ?? ''}`.toLowerCase();
	return query.toLowerCase().trim().split(/\s+/).every((term) => text.includes(term));
}
