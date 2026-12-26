# Live sharing operations

The calculator uses Jazz device accounts. The SDK stores the device key in the browser and
renews the app-scoped bearer proof, which lasts up to one hour. On the first connection after
the alpha upgrade, the calculator imports the existing key and clears the old entry only after
a successful restore. Existing 24-word recovery phrases still work.

Browsers use the Jazz thin client through `/api/jazz` on the calculator’s own origin. Device
drafts stay in the calculator’s local library. Jazz streams query results without storing
another local copy of the shared build. The HTTP API verifies the device proof for protected
operations. Clients can write only their own presence rows for a current build generation.
Vercel uses the SDK's WebSocket handlers. An offline participant ages out locally without
restarting the subscription. Opening Backup requests the owner's list of share summaries.
Attaching a share fetches its current snapshot and checks ownership again.

## Cloud migration and recovery

Production uses the `lt-damage-calculator-beta` Jazz Cloud app. The alpha.53 app and
the temporary migration backup were retired after verification. There is no alpha rollback
target. Use a build compatible with the active beta core for any rollback.

The new core assigns its own account UUIDs. Durable grants use the verified device identity
subject, which stays the same when a browser restores the same key. The original site origin
must stay stable for access to the device library.

## Development and schema changes

`npm run dev` opens a persistent SQLite database under `.jazz/` on the first Jazz request.
Tests start isolated, in-memory cores. Neither needs deployment credentials.

Edit tables and permissions together in `src/lib/schema.ts`. Run `npm run jazz:generate`
and review `jazz.app.json`, `jazz.permissions.json` and `jazz.generated.ts` in `src/lib`.
Commit these alongside any schema migration and snapshot. CI checks for stale files with
`npm run jazz:validate`. Use `npx jazz-tools migrations create --schema-dir src/lib --name <name>`
for structural changes. The archived alpha migration and snapshots in `src/lib/migrations/legacy/`
document the original presence rollout. The beta schema keeps the existing tables, column
names and UUID references.

## Deployment configuration

This project uses an existing [Jazz Cloud v2 app](https://jazz.tools/docs/setup/deployment/jazz-cloud).
The SvelteKit backend now authenticates to its core and publishes the generated schema and
permissions on startup. A Vercel Preview with no app ID provides local drafts and snapshots only.
If live sharing is enabled in Preview, give it a separate app and credentials.

Configure these Vercel settings. The Production build
checks the required live-sharing values. Only `PUBLIC_JAZZ_APP_ID` goes into the browser bundle.

| Setting | Purpose |
| --- | --- |
| `PUBLIC_JAZZ_APP_ID` | Use the active beta core's app ID to scope device proofs. Rebuild after changing it. |
| `JAZZ_SERVER_URL` | Server-only core URL, typically `https://v2.sync.jazz.tools/`. |
| `JAZZ_ADMIN_SECRET` | Store the matching app’s admin credential as a sensitive server variable. The beta SDK requires it at runtime. The previous `JAZZ_BACKEND_SECRET` cannot authorize the beta backend. |
| `JAZZ_PUBLIC_URLS` | Optional comma-separated absolute browser endpoints to restrict accepted URLs behind a proxy. Include `/api/jazz` on each URL. |
| `CRON_SECRET` | Keep the production-only credential for the daily cleanup. |

Never give preview code the production secret. Keep schema changes compatible with
the active deployment while a release is in progress.

## Production releases

Vercel builds pushes to `master`. Require **Production Jazz release** as a Vercel Deployment
Check for the same commit before automatic production domain assignment. The serialized job in
`.github/workflows/production-release.yml` runs only on `master`, checks the generated bindings,
type-checks the app and CLI, and runs the tests.

Keep these secrets in the protected GitHub `Production` environment, restricted to `master`.
They must match the Production Vercel app.

- `JAZZ_PRODUCTION_APP_ID`
- `JAZZ_PRODUCTION_SERVER_URL`
- `JAZZ_PRODUCTION_ADMIN_SECRET`

The release job passes the secrets only to `scripts/publish-jazz.ts`. It uses the same generated
bundle and `createJazz` as the runtime, waits for the core to accept the bundle and closes the
connection. Publication is idempotent. To retry, rerun the failed job for that commit or dispatch
**Production release** from `master`. A change to a Vercel environment variable requires a fresh
deployment.

## Optional hardening as usage grows

- Vercel's automatic DDoS mitigation, request-size limits, and the application's quotas are a
  reasonable starting point for a small trusted beta. If links are published broadly or traffic
  grows, add platform or WAF limits to anonymous create, edit-link redemption, and write routes.
  Device accounts are free to create, so per-identity quotas are a UX guardrail rather than a
  complete public abuse boundary.
- Alert on unexpected live-build API failures, missing daily cleanup completion logs, cleanup runs
  where `failed` is non-zero, and a growing expired-row backlog. Track backlog size or the age of the
  oldest expired row outside the request path so cleanup saturation is visible before retention
  targets are missed.

## Retention and limits

- An unpinned live build expires 30 days after its last successful content edit.
- The API rejects an expired build immediately, and subscribed app clients stop following it at its
  `expiresAt` timestamp. The daily job is storage cleanup, not the clock that enforces the app UX.
- Pinning makes it permanent until the creator unpins or stops it.
- Each device account may have 20 active builds and 5 pinned builds.
- Each edit-link generation may be redeemed by at most 32 distinct editor identities; replacing
  the edit link removes the prior generation's active grants and starts a fresh editor set.
- Vercel calls `/api/internal/cleanup-live-builds` daily with `CRON_SECRET`. Each invocation drains
  batches of up to 50 rows until no expired rows remain or its eight-second runtime budget is used.
  A failed row does not block later candidates; completion logs report `examined`, `deleted`, and
  `failed` counts for builds and presence. Cleanup deletes capability/editor/presence children
  before the build and independently removes presence rows whose system-managed Jazz update time
  is older than 24 hours. A client-supplied heartbeat timestamp cannot extend that retention bound.
- A connected, visible live-build tab publishes one presence row. Rapid focus changes settle
  for 100 ms before the editor’s current field is sent. Idle tabs send a heartbeat every 20 seconds. The UI hides a
  row after 45 seconds without a heartbeat. Presence never updates build content, revision,
  `lastEditedAt`, or expiry.
- Jazz v2 deletion is a tombstone in append-only history. Cleanup makes rows unavailable and keeps
  the active dataset bounded, but it does not promise immediate physical byte reclamation in Jazz
  Cloud. Presence therefore records only a canonical field/panel key—never pointer coordinates,
  typed values, names, or edit secrets. Build payloads remain gzip-compressed and capped at 32 KiB
  compressed / 64 KiB decoded.

## Live editing

- Local drafts and snapshots load without the Jazz runtime. A public view link fetches the build
  while the device session connects. Only the edit-link confirmation grants editing. A reload
  after confirmation opens the attached device draft. Explicit view links always open read-only.
- Edits save to the device as you type. Shared changes are sent after a 650 ms pause, on field
  blur, or when the tab is hidden. The browser sends one patch at a time. On acknowledgement it
  merges any edits made since dispatch into the server result. Reconnection uses the last synced
  title and calculator inputs as the comparison point.
- Incoming revisions preserve filters and local edits. If the same field diverges, automatic
  writes pause. **Use shared version** discards the local edits. **Keep a copy** saves the local
  version as a separate draft and restores the linked draft to the shared version in one write.
- The Jazz subscription tracks revision, edit generation, pin state and expiry. Matching
  acknowledgements require no second snapshot read. Replacing an edit link changes the generation
  even when no input changed, so previous editors recheck their grants and keep a local draft.

## Security model

View links are unlisted, not confidential. Anyone who obtains a view link can read the build, and
public Jazz rows may be enumerable. Because the payload is deliberately public to support direct
Jazz subscriptions, a custom Jazz client may still read an expired row until the cleanup job
deletes it; do not use expiry as a confidentiality boundary. Edit links carry a 256-bit fragment
secret; fragments are removed from the address bar before network loading begins and are not sent
in HTTP requests. The UI exchanges the secret for an identity-bound editor grant. Rotating an edit
link revokes all prior grants.

All content mutations go through the API. It validates proof, quotas, expiry, revision and JSON
Pointer leaf changes, then recomputes the frozen calculator summary before storing the compressed
envelope. Same-field divergence returns HTTP 409 with the current build; unrelated leaf changes can
merge. Jazz serializable transactions keep each mutation together with its permission, revision
and quota checks. The service retries explicit transaction conflicts up to three times. It never
replays a write after an ambiguous network failure. Clients should follow the returned revision
and subsequent subscription updates.

Presence rows are public, non-authoritative UI hints. Jazz permissions allow a device account
to insert or update only a row attributed to itself for a current live-build generation, and to
delete only its own row. A custom client can misreport its own activity, but presence is never used
to grant edit access, keep a build alive, or resolve content conflicts.
