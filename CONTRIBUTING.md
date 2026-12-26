# Contributing — EL GOLEA CLOUD

Conventions codified from Waves 8–12. When in doubt, mirror the nearest existing wave.

## Workflow

- Work on the session branch (`arena/…`); never commit to `main` directly.
- One wave = one PR. Title example: `Wave 10.1: post-audit security corrections (ADR-042)`.
- The **CI gate is mandatory**: `.github/workflows/verify.yml` runs typecheck + build + the full suite battery on every PR. A red gate blocks merge — numbers are never self-reported.
- After merge: rebuild the download ZIP (`npm run package:local`, commit on the branch), append the wave addendum to the `v1.1.0` release notes, restart the preview, smoke it.

## Verification

```bash
npm run verify          # full battery (spawns :3097 with a fresh temp DATA_DIR)
VERIFY_ONLY=entitlement,8x npm run verify   # substring filter while developing
npm run check           # tsc --noEmit && build && verify
node scripts/verify-<slug>-<wave>.mjs       # a single suite (needs :3097 or its own spawn)
```

## Adding a verification suite

- Path: `scripts/verify-<slug>-<wave-or-phase>.mjs` (e.g. `verify-chargily-purchases-9e.mjs`).
- It must be **re-runnable**: unique temp `DATA_DIR` per run (never a fixed path), and if it spawns a server use a free dedicated port (3100+ range in use: 3098–3123) and kill it in `finally`.
- Static assertions read the **aggregate server source** (index + `server/routes/*.mjs` in mount order), never `server/index.mjs` alone.
- Prove **rejections**, not only acceptances (Wave 10 doctrine): forbidden role → 403, expired → blocked, second trial → 409, and the audit row persisted.

## Adding routes

- New HTTP surface goes in `server/routes/<group>.mjs` as `registerXRoutes(app, ctx)`, mounted from `server/index.mjs` **in original order** (registration order is behavior).
- Route modules import domain modules directly (`../billing.mjs` etc.); preamble helpers/state arrive via `routeCtx` destructuring. Never reach into `index.mjs` scope.
- Preamble stays lean: app setup, middleware, shared helpers, scheduler, boot.
- Domain/platform modules live in `server/core|services|domain|security|sync/` (Wave 12B); seed data slices live in `server/core/seed/` composed by `server/core/seed.mjs`.
- Frontend types live in `src/types/<domain>.ts` (barrel `src/types.ts`, Wave 12C); API methods live in `src/lib/api/<domain>.ts` (facade `src/lib/api.ts`, shared plumbing in `api/core.ts`); components live in `src/components/<area>/` (`shell|identity|organization|commerce|verticals|platform|portal`). Suites grep frontend sources via `scripts/_src-aggregate.mjs` (`readTypes()`/`readApi()`). Split mega-views extract sections as presentational children under `<view-dir>/` with state kept in the parent (Wave 13A, ADR-047); suites read them via `readWithDir(file, dir)`.

## Decisions & roadmap

- Every decision wave adds `docs/adr/ADR-<NNN>-<slug>.md` (next sequential number; see `docs/README.md` index) and a `ROADMAP.md` entry in the wave's established Arabic format.
- Honesty doctrine (standing): empty = hidden, never fabricate (no fake counters/testimonials); owner-editable values (prices, identity, WhatsApp) live in consoles, not code.
- Entitlement doctrine (standing): access is derived server-side from verified payment / recorded trial grant / reason-bound owner grant. Tenant accounts never write their own lifecycle.

## Environment

- Copy `.env.example` to `.env`. Production fails closed: missing `SESSION_SECRET`/`SECRETS_ENCRYPTION_KEY`/gateway keys → 503s, never silent sandbox success.
- `TRUST_PROXY=1` behind Caddy (the only setup where `X-Forwarded-*` is honored). `APP_BASE_URL` pins canonical webhook/checkout URLs.

## Local run

```bash
npm install
npm run build          # production frontend into dist/
npm run dev            # dev server + Vite middleware (:3000)
```
