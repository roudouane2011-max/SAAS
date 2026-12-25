# ADR-028 — Security Hardening (Wave 8T, response to external penetration review)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** external review of a local production-mode copy (`owner-supplied pentest notes`)

## Context

An external security review tested a production-mode copy and found critical, **all verified in code**:

1. **Unauthenticated founder impersonation** — the "Instant Demo Mode Fallback" in `extractAuthContext` promoted any no-token request to a founder session, and `x-organization-id` selected *any* tenant (school students readable).
2. **Unauthenticated total wipe** — `POST /api/reset` had no auth at all.
3. **Forgeable sessions** — `SESSION_SECRET` fell back to a hardcoded constant published in the repo; anyone could mint a founder token (and pull a full backup via Dev Center).
4. **Published demo passwords** (`vip2026`) on every seed account incl. founder.
5. **Silent data loss** — `readStore` caught any error (e.g. truncated `store.json` after power loss) and silently reseeded demo data; `writeStore` wrote non-atomically.
6. **Free subscriptions** — webhook handlers skipped signature verification whenever the gateway secret env var was unset (`if (secret && !verify…)`), so a forged unsigned "paid" callback activated plans.

The reviewer also noted (correctly, not addressed by code in this wave): PostgreSQL is not yet the operational store (JSON file is; PG schema/RLS exist as the migration target — issue #14), `server/index.mjs` is ~9k lines (split planned), and scope spans many sectors (owner decision: pick one paying sector).

## Decision — production/dev gating model

Security-critical conveniences become **development-only**, with production failing closed:

- **Sessions** (`server/auth.mjs`): `SESSION_SECRET` ≥16 chars mandatory in production (server refuses to boot otherwise); development uses an ephemeral per-process secret (unforgeable, dies on restart). The hardcoded fallback is deleted.
- **Demo fallback**: enabled only when `NODE_ENV !== 'production'` or `ALLOW_DEMO_MODE=true` (loud startup warning when forced on in prod). Unauthenticated production requests get an explicit 401 — never a promoted founder.
- **Reset** (`POST /api/reset`): production requires a founder session **and** `ALLOW_RESET=true` (401/403 otherwise); development keeps the unauthenticated convenience. Every reset is audited (`security.store_reset`).
- **Webhooks**: missing gateway secret → `503` in production (unverifiable callbacks never activate anything); development accepts with a loud warning. Present-but-invalid signatures remain `401` everywhere.
- **Store integrity** (`server/db.mjs`): atomic writes (temp file + rename, power-loss safe); `DATA_DIR` env override; corrupt `store.json` is **quarantined** (`store.json.corrupt-<ts>`) — production refuses to start serving data (loud FATAL + throw) instead of silently reseeding; development recovers with the demo seed.
- **Production seed**: fresh prod stores randomize every seed user's password (printed once to the operator log) — the published `vip2026` never works in production.
- **Frontend**: boot-time 401 (production, no session) renders a sign-in gate (email/password → login → reload) instead of a dead error loop.
- **Local starters** (`start-local.bat/.sh`): persist a per-machine secret in `.local-secret` (gitignored) so the production-mode local trial boots securely with stable sessions; README-LOCAL-AR updated accordingly.

## Consequences

- Production mode now behaves like production: login required, reset locked, webhooks verify-or-refuse, secrets enforced, corruption fails loudly. Development/preview and the entire QA regression (31 suites) are unaffected by design (dev gates preserve the test/demo ergonomics).
- Local production trial: first boot prints randomized seed passwords in the server window (save the founder one); `.local-secret` must stay private.
- Still open (owner decisions, tracked separately): PostgreSQL as sole operational store (#14), `index.mjs` modular split, single-sector focus. Nothing from this wave was ever publicly deployed (sandbox preview + owner's local copy only) — no incident exposure window beyond those.

## Verification

`scripts/verify-security-hardening-8t.mjs` **34/34**, including a spawned **production** server (isolated `DATA_DIR`, port 3099) replaying the reviewer's exploits — all must fail:
- no-token `/api/state` → 401; `x-organization-id` trick → 401; anonymous `/api/reset` → 401; founder reset without `ALLOW_RESET` → 403
- forged token signed with the old hardcoded secret → 401 (dev and prod)
- founder login with `vip2026` → 401 in prod; generated password from the boot log → 200
- unsigned webhook with no secret configured → 503 in prod
- corrupted `store.json` → quarantine file created, API refuses (500, no silent reseed), loud log
Plus static assertions (no fallback secret string in code, gates present) and dev-mode regression: full suite **1131/1131 across 31 suites**.
