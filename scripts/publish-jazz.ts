import { acceptDeviceAccounts, createJazz, remote } from 'jazz-tools/backend';
import { app } from '../src/lib/jazz.generated.ts';
import permissions from '../src/lib/jazz.permissions.json' with { type: 'json' };

function required(name: string) {
	const value = process.env[name]?.trim();
	if (!value) throw new Error(`Missing Jazz release setting ${name}`);
	return value;
}

const appId = required('PUBLIC_JAZZ_APP_ID');
const url = required('JAZZ_SERVER_URL');
const secret = required('JAZZ_ADMIN_SECRET');

// Use the same bundle as the deployed backend. ready() waits for the core to
// accept the schema, migrations and permissions before Vercel can promote it.
const jazz = createJazz({
	app,
	permissions,
	store: remote({ appId, url, secret }),
	authenticate: acceptDeviceAccounts
});

try {
	await jazz.ready();
	if (jazz.appId !== appId) throw new Error('The Jazz core returned an unexpected app ID.');
	console.log('Jazz accepted the release bundle.');
} finally {
	await jazz.close();
}
