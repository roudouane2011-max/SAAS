# ADR-029 — Architecture Hardening (Wave 8U, follow-up to external architecture review)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** owner-supplied architecture review (monolith growth, bundle size, multiple storage/sync layers, schema drift risk, `dist/` in the transfer ZIP)

## Context — claims verified in code before changing anything

1. **Schema drift was real.** `database/schema.sql` (applied by Docker `docker-entrypoint-initdb.d` and mirrored by the PG layer) defines **41 tables / 38 RLS policies**, but `server/schema.pg.mjs` — despite a header claiming a 1-to-1 match — defined only **3** Drizzle tables. Any future PG-side query work would silently miss most of the schema.
2. **Route surface audit.** `server/index.mjs` registers ~220 routes. A marker scan flagged 17 handlers without an inline auth call; manual inspection showed nearly all are intentional public endpoints (health, login/register, pricing catalogue), helper-guarded (`requirePricingSession`, the shared IMEI handler), or signature-verified webhooks. One was a genuine exposure: **`GET /api/cloud/schema-sql` served the full DDL map unauthenticated** — free reconnaissance for an attacker.
3. **Sync engine was sound, audit label was not.** `POST /api/sync/push` requires `sales.write` + a real token, binds the tenant from the session (never the payload), dedupes on `(tenantId, clientOpId)`, and persists failed receipts for ops that carry a `clientOpId`. But every batch — including all-failed ones — was audited as `sync.push_applied` with default `success` status.
4. **Bundle was monolithic.** The built entry chunk was **1,146,878 bytes** because all 23 route views were statically imported by `App.tsx`.

## Decision

- **One schema source of truth.** `database/schema.sql` stays canonical. `server/schema.pg.mjs` is now a **generated file** (`scripts/generate-pg-schema.mjs`, header: "GENERATED FILE — DO NOT EDIT") regenerated from the SQL: tables, column types, PRIMARY KEY, NOT NULL, UNIQUE, and simple defaults. Foreign keys, CHECKs, indexes, RLS policies, `gen_random_uuid()::text` id defaults and numeric defaults remain SQL-only by design (documented in the generator header). The 8U suite asserts **byte-exact regeneration** equality, so drift fails CI instead of accumulating silently.
- **Schema viewer locked down.** `/api/cloud/schema-sql` now requires an authenticated **founder (HQ) session** (401 without token, 403 for other tenants). The frontend caller sends auth headers (`buildHeaders()`).
- **Code-split views.** The 23 route views in `App.tsx` load via `React.lazy` + a `Suspense` boundary (Arabic loading fallback). Entry chunk: **1,146,878 → 316,042 bytes (−72%)**; each view ships as its own chunk fetched on tab navigation — the right trade-off for slow connections.
- **Outcome-accurate sync audit.** Batch audit action/status now reflect the result: `sync.push_applied`/`success`, `sync.push_partial`/`partial` (some applied, some failed), `sync.push_failed`/`failed` (nothing applied). Duplicate-only batches audit as success with `details.duplicates`.

## Consequences

- Seeded/runtime behaviour is unchanged where it was correct: dev ergonomics preserved, sync dedupe semantics untouched, PG mirror layer now actually mirrors all 41 tables when `DATABASE_URL` is configured.
- The generated Drizzle schema is a *mirror*, not a migrator: FKs/CHECKs/RLS/indexes still live only in `schema.sql`, which remains what Docker/initdb and Supabase apply. Empty-database PG execution was **not** re-verified in the sandbox (no `psql`/PostgreSQL/Docker binaries available) — that remains field/server work (#14/#15).
- Still open by owner decision (unchanged by this wave): PostgreSQL as the sole operational store (#14 — runtime store remains `data/store.json` with PG as mirror), splitting `server/index.mjs` (~396 KB, ~220 routes) into modules, and freezing all but one paying sector. The local-transfer ZIP intentionally contains built `dist/` for one-click offline local trials; releases should be rebuilt from source.

## Verification

`scripts/verify-arch-hardening-8u.mjs` **48/48** against a spawned dev server (`DATA_DIR` isolated, port 3108):

- Schema: 41 SQL tables / 38 policies; generated Drizzle file byte-identical to regeneration; 41/41 exports; spot columns (`paymentTransactions.invoiceNo`, `users.passwordHash`, …) present; no unmapped types.
- Endpoint: anonymous → 401, retail tenant → 403, founder → 200.
- Bundle: 23 lazy views, no static view imports, entry chunk < 500 KB (actual 309 KB), 23 view chunks.
- Sync conflicts: valid sale applies once (stock 65 → 63); exact retry deduped with original ref; **altered-payload retry deduped first-write-wins**; over-stock offline sale rejected softly with stock untouched; all-failed batch persists failed receipts (missing-`clientOpId` op reported but never persisted) and audits `sync.push_failed`/`failed`; mixed batch audits `sync.push_partial`/`partial`; same `clientOpId` under two tenants applies independently.

Full regression after 8U: **1179/1179 across 32 suites**.
