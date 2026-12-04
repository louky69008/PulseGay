# PulseGay

French-language community app for gay and bisexual adults, with themed rooms,
After d’After group events, nearby profiles, matching, private messaging and moderation.

## Run and check

Use the managed workflows:
- `artifacts/pulsegay: web` — React + Vite frontend, root preview.
- `artifacts/api-server: API Server` — Express backend, `/api` and the original protected example portrait URL.

Checks:
- `pnpm --filter @workspace/api-server test` — imported application regression tests.
- `pnpm --filter @workspace/pulsegay run typecheck` — frontend TypeScript check.
- `node scripts/migration-smoke.mjs` — Playwright registration, profile persistence,
  logout/login, authorization and route checks against the running local app.
  This deliberately refuses remote-database mode. Uses the provided Chromium;
  `CHROMIUM_PATH` can override its executable. Screenshots go to ignored `generated-artifacts/`.
- `pnpm --filter @workspace/api-spec run codegen` — regenerate shared API helpers.

## Structure

- `artifacts/pulsegay/src/app/` — preserved imported pages and interactive screens.
- `artifacts/pulsegay/src/lib/navigation.tsx` — client-side navigation replacements.
- `artifacts/pulsegay/src/app/globals.css` — original theme and typography.
- `artifacts/pulsegay/public/` — original landing image and install icons.
- `artifacts/api-server/src/product/` — imported request handlers and domain logic.
- `artifacts/api-server/src/runtime/` — Express bridge, signed-session identity,
  database adapter and server-only environment.
- `artifacts/api-server/drizzle/` — original SQLite/D1 migrations.
- `artifacts/api-server/tests/` — preserved application regression tests.
- `.migration-backup/` — untouched imported project reference; not deployed.

## Database and account boundary

The imported app uses Cloudflare D1 (SQLite), not PostgreSQL. No live database
connection or database contents were included in the import. Do not silently
replace it with the scaffold PostgreSQL database.

Development without D1 configuration uses an isolated SQLite database under the
API artifact’s ignored `.data/` directory. It contains local test/preview accounts,
not the original site's members. Original migrations apply only to this local database.

Production intentionally refuses to start without all three server settings:
`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `CLOUDFLARE_API_TOKEN`.
They connect the original D1 database through Cloudflare’s REST API; startup
never initializes or changes that remote schema. Configure them securely before publishing.

Standalone email/password authentication is preserved. Identity comes only from
signed session cookies; old ChatGPT/hosting identity headers are never trusted.
Session signing uses `PULSEGAY_SESSION_SECRET`, or the workspace `SESSION_SECRET`.

## Optional original services

Email verification and password-reset delivery need `BREVO_API_KEY`,
`PULSEGAY_MAIL_FROM` and `PULSEGAY_PUBLIC_URL`. Configure the public URL from the
actual published app, not the development domain. Verification is enforced only
when `PULSEGAY_REQUIRE_VERIFIED_EMAIL=true`, matching the imported app.

AI text/tag suggestions and translations use `GEMINI_API_KEY`. GIF search supports
`TENOR_API_KEY`. Owner/designer preview and moderation use the existing
`PULSEGAY_OWNER_EMAIL` and `PULSEGAY_MODERATOR_EMAIL` settings; campaign administration
also checks the stored member role. Never grant elevated roles through client data.

These external-service settings were not supplied by the import. Missing service
configuration must produce the original explicit unavailable responses, never
fabricated success.
