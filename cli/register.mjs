// The calculator's TypeScript modules use .js specifiers for the site bundler.
// Resolve those relative imports directly from source in Node 24.
import { registerHooks } from 'node:module';

const calculator = new URL('../src/lib/calculator/', import.meta.url).href;

registerHooks({
	resolve(specifier, context, resolve) {
		try {
			return resolve(specifier, context);
		} catch (error) {
			if (error.code !== 'ERR_MODULE_NOT_FOUND' || !context.parentURL?.startsWith(calculator)
				|| !specifier.startsWith('./') || !specifier.endsWith('.js')) throw error;
			return resolve(specifier.slice(0, -3) + '.ts', context);
		}
	}
});
