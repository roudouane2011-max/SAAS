# ADR-045 — Server Module Grouping + Seed Split (Wave 12B)

**Status:** Accepted · **Date:** 2026-12-26 · **Supersedes:** none · **Context:** Wave 12A (owner-ordered organization program) grouped everything except the server's own 33 flat modules. `server/*.mjs` mixed infrastructure (`db`, `auth`, `audit`), platform services (`billing`, `storefront`, AI stack), sector domain suites, and security utilities in one namespace — and `seed.mjs` alone was 3,744 lines of computed data. Wave 12B groups the modules and splits the seed, with the full battery as guardrail.

## Decision (Wave 12B)

- **Module groups** (entrypoint `index.mjs` and `routes/` stay put):
  - `server/core/` — `db`, `auth`, `audit`, `rbac`, `entitlement`, `pg-store`, `schema.pg` (generated), `seed` (composer + slices)
  - `server/security/` — `secretsCrypto`, `providerUrl`
  - `server/services/` — `billing`, `pricing`, `storefront`, `aiCompany`, `aiProvider`, `supportAi`, `aiBuilder`, `notifications`, `notifyProvider`, `devCenter`, `customerPortal`, `opsLaunch`, `launchCenter`
  - `server/domain/` — `commerce`, `phase6Suite`, `clinicProSuite`, `deliveryWassalni`, `bookstoreMarketSuite`, `schoolAndAiInvoiceSuite`, `autoPartsSuite`
  - `server/sync/` — `offlineSync`, `offlineLicense`
- **Mechanical relocation**: `git mv` for all 31 modules; 157 import specifiers rewritten by resolution (old location → mapped target → new relative path) across `index.mjs`, the 24 route modules, the moved modules themselves, and the seed slices. Suite root-relative literals (`server/<mod>.mjs` reads, `file://` child-script paths, `new URL('../server/…')`) remapped in the same pass. The Drizzle generator (`scripts/generate-pg-schema.mjs`) now writes `server/core/schema.pg.mjs`; the 8U byte-exact drift guard follows it.
- **Location-sensitive paths fixed**: `db.mjs` and `audit.mjs` resolve the default data dir as `../../data` from `core/`; `launchCenter.mjs` resolves the repo root as `../..` from `services/`. Verified live: with `DATA_DIR` unset the server boots against the repo-root `data/store.json` and creates no stray `server/data`.
- **Seed split (textual, verbatim)**: `INITIAL_SEED` is *computed* at import (scrypt hashes via `hashPassword`, `trialEndsAt` from `Date.now()`), so JSON serialization would freeze values and rot trial dates — rejected after a deep-equal probe exposed exactly that. Instead the object literal was split **by source text** at its 76 top-level keys into 8 domain slices (`core/seed/{tenants,plans-ops,commerce,school,accounting,clinic,delivery-market,platform}.mjs`); a string-aware scanner proved byte-for-byte reassembly before writing. `core/seed.mjs` composes the slices; dynamic values still compute at import (verified: founder hash verifies `vip2026`, clinic `trialEndsAt` ≈ now+11d).

## Verification

`node --check` clean across all server modules and suites; boot smoke (health/login/state/storefront) green; seed dynamics verified directly. **`npm run verify`: 44/44 suites passed** — including the 8U schema drift guard against the relocated generated file and the 9A seed-initialization assertion (now reading the composer + slices aggregate).

## Consequences / deferred (by plan)

- New server code lands in its group folder; suites keep using root-relative `server/<group>/<mod>.mjs` paths (documented in `CONTRIBUTING.md`).
- `index.mjs` preamble decomposition (`buildHydratedResponse`, `provisionNewOrganization` → core modules) remains available when a wave next touches them.
- **Wave C next**: frontend monolith split (`types.ts` 2,561 lines, `api.ts` 1,665, 38 flat components).
- Unchanged bounds: Tauri `cargo check` on a Rust machine (9D); Chargily live keys + one real payment (9E); PG runtime/RLS (#14).
