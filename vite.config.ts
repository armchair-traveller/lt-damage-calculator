import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { jazzSvelteKit } from 'jazz-tools/dev/sveltekit';

export default defineConfig(({ mode }) => ({
	plugins: [
		...(mode === 'test' ? [] : [jazzSvelteKit({ inspector: process.env.JAZZ_INSPECTOR === 'true' })]),
		tailwindcss(),
		sveltekit()
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
}));
