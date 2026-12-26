# LaTale Damage Calculator

Personal LaTale damage calculator for comparing current stats, candidate stat changes, buffs, and equivalence values.

## Stack

- SvelteKit 3 SPA with Vercel API routes
- shadcn-svelte initialized with Luma + Zinc
- Jazz Cloud v2 for accountless live-build sharing
- Device-local named drafts and portable snapshot links
- Vitest regression tests for formula outputs

## Development

Use Node 26 LTS (see `.node-version`). The local CLI also runs on Node 24.

```sh
npm ci
npm run dev
```

Live sharing uses a local Jazz database in the ignored `.jazz/` directory during development.
No cloud credentials are needed. Set `OPENAI_API_KEY` in `.env.local` to enable screenshot imports.
See [live sharing operations](docs/live-sharing.md) before deploying to Vercel.

To try a comparison, open the build title menu and choose **Open example build**. This adds a separate Rainia draft. Use **/** to find a stat, **Enter** to move down a column and **Shift + Enter** to go back.

See [artwork and usage notes](docs/chibi-art.md) for the Korean LaTale images.

## Verification

```sh
npm run check
npm test
npm run jazz:validate
npm run build
```

`npm run check` and `npm test` include the CLI. After editing the Jazz schema or permissions
in `src/lib/schema.ts`, run `npm run jazz:generate` and commit the generated files.

The npm overrides keep Bits UI on a SvelteKit 3-compatible version of Runed and pull in
patched tar, esbuild and OpenTelemetry dependencies. Recheck them when upgrading the
Vercel adapter, Bits UI or Jazz with `npm ls --all` and `npm audit`.

Formula maintenance notes live in [docs/BLUEPRINT.md](docs/BLUEPRINT.md). Deployment, security,
and retention details for live links are in [docs/live-sharing.md](docs/live-sharing.md).
