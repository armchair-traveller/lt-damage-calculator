import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value?.trim() || undefined;

// Local development uses SQLite. A preview without a Jazz app is a standalone calculator.
function productionSetting(value: string | undefined) {
	const setting = optional(value);
	if (!setting && process.env.VERCEL_ENV === 'production') {
		throw new Error('Required for live sharing in Vercel Production.');
	}
	return setting;
}

export const variables = defineEnvVars({
	PUBLIC_JAZZ_APP_ID: { public: true, static: true, schema: productionSetting },
	JAZZ_SERVER_URL: { schema: productionSetting },
	JAZZ_ADMIN_SECRET: { schema: productionSetting },
	JAZZ_PUBLIC_URLS: {
		schema: (value) => optional(value)?.split(',').map((url) => url.trim())
	},
	CRON_SECRET: { schema: productionSetting },
	OPENAI_API_KEY: { schema: optional }
});
