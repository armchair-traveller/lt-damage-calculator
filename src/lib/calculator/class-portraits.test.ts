import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { CLASS_ART_BY_PRESET } from './class-art.js';
import { getClassPortrait } from './class-portraits.js';

describe('class portraits', () => {
	it('provides matching local artwork for every class and weapon variant', async () => {
		const sources = new Set(Object.values(CLASS_ART_BY_PRESET).map((art) => art.src));
		for (const src of sources) {
			const portrait = getClassPortrait(src);
			expect(portrait.src).toBe(src.replace('/classes/', '/chibi/').replace('.png', '.webp'));
			const file = resolve('static', portrait.src.slice(1));
			const image = await sharp(file).metadata();
			expect(image.format).toBe('webp');
			expect(image.hasAlpha).toBe(true);
			expect(Math.max(image.width, image.height)).toBeLessThanOrEqual(450);
		}
	});
});
