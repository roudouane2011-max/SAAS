# ADR-031 — Revenue Guard + Store Integrity (Wave 8W, disposition of the PC-copy audit)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** owner-supplied re-audit of the PC copy (`D:\App\elgolea-cloud-local`, hash-compared against the previously audited ZIP)

## Context — audit disposition

The PC-copy audit confirms the fatal findings from the first audit are closed in code (8T/8U/8V) and upgrades the verdict to "ready for one controlled pilot tenant, not public sale". Three items remained valid in current code:

1. **Revenue hole (the audit's #1 remaining item):** `server/billing.mjs` was byte-identical to the audited version — with no gateway keys configured, both Chargily and Stripe checkout creators return `status: 'paid'` (sandbox), so `POST /api/billing/checkout` activated subscriptions for free **in production too**. Any billing-privileged user of a keyless production deployment could self-activate plans.
2. **Pre-existing dev-created stores keep the published password in production:** 8T randomized *fresh* production seeds and 8V stopped *re-adding* seed users during migration — but a store created under development (hashes of `vip2026`) and later booted with `NODE_ENV=production` kept working published credentials.
3. **JSON read-modify-write race:** handlers that `await` mid-flight (e.g. gateway checkout creation) between `readStore()` and `writeStore()` can interleave; the last writer silently drops the other's update.

Also noted: development mode keeps all dangerous conveniences open (by design for local testing) — protection depends entirely on `NODE_ENV=production`; and the PC copy itself has no `.git` (owner action, outside this repo's reach).

## Decision (Wave 8W)

- **Production sandbox gate (`server/billing.mjs`):** new `GatewayNotConfiguredError` (HTTP 503). Both checkout creators throw it instead of returning sandbox-`paid` when `NODE_ENV=production` and their key is absent. The checkout route maps it to an explicit `503 { error: '… gateway is not configured on the server (503)' }` — no transaction is recorded, nothing activates. Development sandbox behaviour is unchanged. (Also fixed en route: the Stripe call site now passes `invoiceNo`/`planName`/`billingCycle` that the creator actually destructures.)
- **Mutation serialization (`server/index.mjs`):** all mutating `/api` requests (non-GET/HEAD/OPTIONS) run through a promise-chain queue, released on response `finish`/`close` with a 120s safety timeout. Read-modify-write cycles can no longer interleave across awaits. GETs stay parallel.
- **Production seed-password scrub (`server/db.mjs`):** on the first store read per process in production, seed accounts (matched by id/email against `INITIAL_SEED`) whose password still verifies against the published demo password are rotated to random passwords, persisted immediately, and logged once for the operator. (Seed hashes are salted per process, so cross-process textual comparison cannot work — verification is required; hence once-per-process.)
- **Exposure warnings:** development mode bound to a non-loopback `HOST` prints an unmissable startup warning; seed-credential log lines now explicitly say to treat server logs as credentials.

## Consequences / accepted residuals

- The JSON store remains a single file — but writes are now atomic (8T), corruption quarantines instead of reseeding (8T), and mutations are serialized (8W). True multi-writer/multi-node operation still requires PostgreSQL as the operational store (#14, owner decision).
- A production deployment without Chargily/Stripe keys now *fails checkout loudly (503)* instead of silently giving plans away — operators must configure keys (or stay in development, where sandbox is explicit).
- Rotated seed credentials are printed to the operator log exactly like fresh-seed ones (8T model); protect the log.
- The PC copy (`D:\App\elgolea-cloud-local`) has no `.git` — syncing it with this repository/ZIP before further work is the owner's step; nothing in this wave modifies that folder.
- Field proofs remain owner operations, not code: one real Chargily payment (small amount, signed webhook), a backup/restore drill on a clean machine with matching counts, and a two-real-tenant isolation check (issues #14/#15). ADR-030 residuals (JWT revocation, integer cents, `FORCE RLS`, manual backups) unchanged.

## Verification

`scripts/verify-revenue-guard-8w.mjs` **20/20**:

- Dev (:3112) with a 250ms-delayed Chargily stub: Stripe sandbox checkout still instant-`paid` in development; **5 parallel checkouts all persist** (transactions 4 → 9, distinct invoices — no lost updates).
- Same `DATA_DIR` rebooted as production (:3111): rotation logged once; `vip2026` login → 401; rotated founder password → 200; Chargily **and** Stripe checkout without keys → 503; transaction count unchanged (9 → 9).

Full regression: **1229/1229 across 34 suites**.
