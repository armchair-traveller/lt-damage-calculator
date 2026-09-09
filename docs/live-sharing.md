# Live sharing operations

Live sharing is accountless. A browser keeps a local-first Jazz identity and proves possession to
the HTTP API with a 60-second bearer proof. Public build payloads are readable by link; edit
capabilities and redeemed editor grants are private, and clients cannot mutate any Jazz table
containing durable build or capability data directly. The sole client-writable table contains
best-effort collaborator presence for an already valid live-build generation.

Device drafts remain in the calculator's own local library. The browser Jazz client is intentionally
memory-backed: its persisted auth secret supplies the stable device identity, while live queries
stream from the sync server without maintaining a second durable copy of each build in the browser.

## Configuration

Preview and Production must use separate Jazz Cloud apps. Give each environment its own
`PUBLIC_JAZZ_APP_ID` and matching `JAZZ_BACKEND_SECRET`; do not point a preview deployment at the
production app or reuse its backend secret. `PUBLIC_JAZZ_SERVER_URL` may be the same Jazz Cloud v2
endpoint. The app id and server URL are browser-visible, while the backend secret is server-only.
The runtime uses an in-memory backend context connected upstream to Jazz Cloud v2, so it does not
write serverless filesystem state.

Configure the Vercel environments as follows:

| Vercel environment | Jazz app | Runtime secrets |
| --- | --- | --- |
| Preview | A preview-only app id and backend secret | `JAZZ_BACKEND_SECRET`; leave `CRON_SECRET` and `JAZZ_ADMIN_SECRET` unset |
| Production | A production-only app id and backend secret | `JAZZ_BACKEND_SECRET` and a production-only `CRON_SECRET`; leave `JAZZ_ADMIN_SECRET` unset |

`JAZZ_ADMIN_SECRET` is a schema-release credential, not an application runtime credential. Keep it
only on a trusted release workstation or in a protected GitHub environment. Publish schema and
permissions to the matching Jazz app before new application code serves production users:

```sh
npm run jazz:validate
npx --no-install jazz-tools deploy "$PUBLIC_JAZZ_APP_ID" \
  --schema-dir src/lib \
  --migrations-dir src/lib/migrations \
  --server-url "$PUBLIC_JAZZ_SERVER_URL" \
  --admin-secret "$JAZZ_ADMIN_SECRET"
```

Keep reviewed migration files and schema snapshots in `src/lib/migrations`. The SvelteKit Jazz dev
runtime discovers that location automatically; CLI migration commands should pass
`--migrations-dir src/lib/migrations` explicitly.

`npm run dev` uses the official Jazz SvelteKit development plugin, which starts a local persistent
Jazz server and publishes schema changes automatically.

### Production releases

Vercel's GitHub integration automatically builds every push to the `master` production branch.
In the Vercel project's Deployment Checks settings, require the GitHub Actions job
**Production Jazz release** and keep automatic production domain assignment enabled. This check
must pass for the same commit before Vercel promotes its build to the production domains. Keep
the check configured when changing the workflow; removing it would allow a build to go live before
its Jazz schema is ready.

The required job runs through `.github/workflows/production-release.yml` on every `master` push,
including workflow-only changes. Create a GitHub environment named `Production`, restrict it to
the `master` branch, and add these secrets to that protected environment:

- `JAZZ_PRODUCTION_APP_ID`
- `JAZZ_PRODUCTION_SERVER_URL`
- `JAZZ_PRODUCTION_ADMIN_SECRET`

The workflow refuses to run from another branch or with an empty required secret. It validates
and tests the selected commit, publishes its Jazz schema and permissions, and verifies the server's
permission head. Releases are serialized so two jobs cannot publish Jazz changes at once. Vercel
builds in parallel using its own environment settings; compilation does not require the new Jazz
schema. GitHub does not build or deploy a Vercel artifact, and no Vercel API token is required.

The current production app remains live while the check and Vercel build run. Jazz schema and
permission changes must therefore remain compatible with that app, including if a later build
fails. For incompatible changes, use separate releases to introduce the compatible schema, move
the app to it, and then remove old behavior.

To retry a failed Jazz release, rerun the failed **Production release** workflow for its original
commit. `workflow_dispatch` on `master` is also available to publish and verify the current branch
head. Vercel promotes a waiting deployment automatically once its required check passes. If the
Vercel build itself failed, retry that deployment in Vercel after fixing the cause. Optional GitHub
environment reviewer approval pauses the required job and therefore pauses production promotion.

Preview schema changes must likewise be published to the preview Jazz app from a trusted release
context before the corresponding preview is used. Never expose an admin secret to pull-request code
or configure it in Vercel.

### Optional hardening as usage grows

- Vercel's automatic DDoS mitigation, request-size limits, and the application's quotas are a
  reasonable starting point for a small trusted beta. If links are published broadly or traffic
  grows, add platform or WAF limits to anonymous create, edit-link redemption, and write routes.
  Local-first identities are free to mint, so per-identity quotas are a UX guardrail rather than a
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
- Each local-first identity may have 20 active builds and 5 pinned builds.
- Each edit-link generation may be redeemed by at most 32 distinct editor identities; replacing
  the edit link removes the prior generation's active grants and starts a fresh editor set.
- Vercel calls `/api/internal/cleanup-live-builds` daily with `CRON_SECRET`. Each invocation drains
  batches of up to 50 rows until no expired rows remain or its eight-second runtime budget is used.
  A failed row does not block later candidates; completion logs report `examined`, `deleted`, and
  `failed` counts for builds and presence. Cleanup deletes capability/editor/presence children
  before the build and independently removes presence rows whose system-managed Jazz update time
  is older than 24 hours. A client-supplied heartbeat timestamp cannot extend that retention bound.
- A visible live-build tab publishes one semantic presence row. It updates immediately when an
  editor moves to another shared field and otherwise heartbeats every 20 seconds. The UI hides a
  row after 45 seconds without a heartbeat. Presence never updates build content, revision,
  `lastEditedAt`, or expiry.
- Jazz v2 deletion is a tombstone in append-only history. Cleanup makes rows unavailable and keeps
  the active dataset bounded, but it does not promise immediate physical byte reclamation in Jazz
  Cloud. Presence therefore records only a canonical field/panel key—never pointer coordinates,
  typed values, names, or edit secrets. Build payloads remain gzip-compressed and capped at 32 KiB
  compressed / 64 KiB decoded.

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
merge. The service uses a Jazz batch and a per-instance lock, but Jazz v2 alpha does not expose a
distributed compare-and-swap primitive, so two simultaneous writes routed to different serverless
instances can still race. Clients must treat the returned revision and subsequent subscription as
authoritative.

Presence rows are public, non-authoritative UI hints. Jazz permissions allow a local-first identity
to insert or update only a row attributed to itself for a current live-build generation, and to
delete only its own row. A custom client can misreport its own activity, but presence is never used
to grant edit access, keep a build alive, or resolve content conflicts.
