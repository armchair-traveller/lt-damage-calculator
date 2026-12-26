// Eye midpoint and face width are percentages of a square containing the uncropped art.
// The first fan kit leaves more transparent space around each figure than the later kits.
function frame(x: number, y: number, width: number, scale: number, offsetY = 0) {
	return { x, y, width, scale, offsetY };
}

const portraits: Record<string, ReturnType<typeof frame>> = {
	hero: frame(47.5, 37.5, 12.5, 1.35),
	'blade-master': frame(52.5, 40.8, 10.4, 1.37, 7),
	savior: frame(48.3, 39.6, 12.9, 1.33, 3),
	archmage: frame(54.6, 41.3, 12.1, 1.46),
	'pop-star': frame(48.3, 35.4, 14.2, 1.35, 3),
	'wind-stalker': frame(48.8, 38.8, 12.9, 1.31, 5),
	'der-freischutz': frame(52.1, 41.7, 12.1, 1.42),
	swordian: frame(48.8, 49.2, 11.3, 1.34, 6),
	'soulless-one': frame(48.8, 39.2, 10.8, 1.46),
	'arc-master': frame(51.7, 42.1, 13.8, 1.49),
	'force-master': frame(47.5, 35, 13.8, 1.34, 2),
	'black-anima': frame(45.4, 36.3, 15.8, 1.34, 2),
	demigod: frame(46.3, 45, 9.6, 1.47),
	'shadow-walker': frame(49.2, 42.1, 10.4, 1.49),
	gatekeeper: frame(47.5, 40.8, 20.4, 1.06),
	'sword-saint': frame(51.7, 35, 21.3, 1.16),
	dokkaebi: frame(51.7, 38.8, 25.4, 0.96),
	highlander: frame(60, 33.8, 22.1, 0.91),
	'sword-dancer': frame(52.5, 36.3, 21.7, 0.92),
	'terror-knight': frame(47.5, 35, 17.9, 0.93),
	psykicker: frame(50.8, 32.9, 25.4, 0.91),
	'phantom-mage': frame(41.7, 32.9, 20, 0.95),
	maestro: frame(60.4, 35.4, 22.9, 0.92),
	'rogue-master': frame(50.4, 41.7, 17.9, 0.92),
	judgment: frame(42.5, 36.7, 17.9, 0.92),
	'star-seeker': frame(47.1, 30, 18.3, 0.93),
	'jewel-star': frame(51.3, 29.2, 25.4, 0.93),
	windia: frame(32.9, 40.8, 18.3, 1),
	rainia: frame(52.9, 47.1, 17.5, 1)
};

export function getClassPortrait(src: string) {
	const slug = src.slice(src.lastIndexOf('/') + 1).replace(/\.png$/, '');
	const key = Object.hasOwn(portraits, slug) ? slug : 'rainia';
	return { src: `/art/chibi/${key}.webp`, ...portraits[key] };
}
