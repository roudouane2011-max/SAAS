# ADR-030 — Security Follow-up (Wave 8V, disposition of the 2026-12-25 static audit)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** owner-supplied static audit (`elgolea-cloud-audit-2026-12-25.md`) performed on the pre-8T local ZIP (186 files, code read only, nothing executed)

## Context — audit disposition

The audited archive predates Waves 8T/8U, so most "critical" findings were already closed and verified by prior waves. Each claim was re-checked against current code:

**Already closed before this audit was read (8T/8U, verified in code + suites):**
- Demo-founder fallback: production now fails closed with explicit 401; fallback is dev-only (8T).
- `POST /api/reset`: production requires founder session + `ALLOW_RESET=true`, audited (8T).
- Hardcoded `SESSION_SECRET` fallback: deleted; production refuses to boot without a ≥16-char secret, dev uses an ephemeral per-process secret (8T).
- Unsigned webhooks in production: missing gateway secret → 503 (8T).
- Store corruption: atomic writes, quarantine, no silent reseed in production (8T).
- Production seed passwords: randomized at first boot (8T).
- Schema drift (3 vs 41 Drizzle tables) and the public `/api/cloud/schema-sql` endpoint: fixed in 8U (generated schema + founder-only viewer).
- Monolithic bundle: code-split in 8U.

**Still valid in current code — addressed by this wave (8V):**
1. **Wildcard CORS** (`app.use(cors())`) — every origin reflected.
2. **No login rate limiting** — unlimited password guesses against any account.
3. **Webhook HMAC over re-serialized JSON** (`JSON.stringify(req.body)`) instead of the exact gateway-signed bytes; no provider payment-status check before activation.
4. **Seed users re-merged during store migration even in production** — a deleted demo account (or a store whose `users` array is missing) would resurrect with the published demo password on upgrade.
5. **No baseline API security headers.**
6. **README stale schema numbers** (21 tables / 18 policies, `v7 → v8`) contradicting the actual 41/38 `v11`.

## Decision (Wave 8V)

- **CORS allowlist**: localhost dev origins + Tauri/Capacitor shell origins always allowed; operators extend via `CORS_ALLOWED_ORIGINS`. Disallowed origins receive no CORS headers (browsers block the read). Same-origin deployments unaffected.
- **Login brake**: in-memory per-(IP,email) failure counter in `server/auth.mjs` — 10 failures within 10 minutes locks the pair for 10 minutes (429 even with the correct password), audited as `auth.login_rate_limited`/`failed`; a successful login clears the counter. Per-process memory matches the single-node JSON-store deployment model.
- **API security headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` on all `/api` responses.
- **Webhook integrity**: the JSON parser captures `req.rawBody` for `/api/billing/webhooks/*`; HMAC is verified over those exact bytes (re-serialized signatures now fail 401). Additionally, an explicit non-paid provider status (`data.status` for Chargily, `payment_status`/`status` for Stripe) is ignored — never activated — while absent status keeps prior behaviour.
- **Production migration guard** (`server/db.mjs`): in production, migration never materializes demo seed users — neither via the additive seed-user merge nor via the seed spread when a store lacks a `users` array. Deleted seed accounts stay deleted.
- **README** corrected to 41 tables / 38 policies (`v2 → v11`), with the honest note that PostgreSQL is currently the mirror/migration layer and JSON the operational store until #14 is decided.

## Accepted residuals (documented, not silently ignored)

- **JWT 7-day tokens without a revocation list** — acceptable for the single-node/local-trial model; a token-version claim is the planned future hardening if multi-node deployment happens.
- **Money as JS floats** (`Number(...)` amounts) — an integer-cents refactor across ~86 sites is its own wave; amounts are DZD with 2-dp rounding discipline today.
- **`FORCE ROW LEVEL SECURITY` not enabled** — the PG mirror sync connects as the table owner; forcing RLS would break it. Revisit when PostgreSQL becomes the runtime store (#14) with a dedicated non-owner app role.
- **No helmet/zod dependencies** — deliberately minimal hand-rolled headers and per-handler validation instead of new dependencies.
- **Backup script remains manual/unencrypted** — field/server ops (#15), unchanged.
- Unchanged owner decisions: PostgreSQL as sole runtime store (#14), `server/index.mjs` modular split, single-sector freeze. Nothing is publicly deployed (sandbox preview + owner's local copy only).

## Verification

`scripts/verify-security-followup-8v.mjs` **30/30**:

- Dev server (:3109): security headers present; evil-origin preflight gets no `Access-Control-Allow-Origin`; Tauri origin allowed; 10 bad logins → 401 ×10, 11th (correct password) → 429; founder unaffected (per-key); lockout audited.
- Webhooks (secrets set): HMAC over exact spaced raw bytes verifies (200); HMAC over re-serialized JSON → 401; Chargily `status:"failed"` and Stripe `payment_status:"unpaid"` correctly-signed payloads are ignored (`provider_status_not_paid`), never activated.
- Prod server (:3110): fresh randomized founder login works; founder seed user removed from `store.json` + schema downgraded to v1; after migration reboot the login returns 401 and the persisted store still contains **no** founder seed user, while other prod users are untouched.

Full regression: **1209/1209 across 33 suites**.
