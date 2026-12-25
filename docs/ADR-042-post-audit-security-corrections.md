# ADR-042 — Post-Audit Security Corrections: Proxy-Header Trust, Stripe Scheme Downgrade, Caddy CSP Hash (Wave 10.1)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** a re-audit after Wave 10 verified the 9F market touches (41/41, `requireAiCompanyHq` on `PATCH /api/storefront/owner/settings`, Algerian phone validation, audit trail) but found three earlier security items still open in the code. Each was confirmed by direct inspection before patching; all three are small, surgical, and behaviorally re-proven below.

## Decision (Wave 10.1)

- **`getBaseUrl` proxy trust** (`server/index.mjs`): `x-forwarded-proto`/`x-forwarded-host` were read unconditionally when `APP_BASE_URL` was unset — any client could spoof them (poisoning webhook URLs and gateway callbacks). Forwarded headers are now honored **only when `TRUST_PROXY_HOPS > 0`**, the same gate `getClientIp` already used for `req.ip`; first value wins from comma lists. `APP_BASE_URL` still overrides everything.
- **Stripe scheme downgrade** (`POST /api/billing/webhooks/stripe`): when the signature header lacked `v1=`, verification fell back to plain `verifyHmacSignature` — a timestamp-less HMAC that is replayable forever — **in production too**. The legacy fallback is now development-only (`!IS_PROD && verifyHmacSignature(...)`); in production only the `t/v1` scheme with the 300s tolerance verifies, anything else is 401 even with a matching HMAC. Chargily's plain-HMAC webhook is its native scheme and is untouched. The no-secret prod → 503 behavior (8T) is unchanged.
- **Caddy CSP** (`Caddyfile`): `script-src 'self' 'unsafe-inline'` replaced with the theme-init inline script's SHA‑256 hash `'sha256-ZBJmUpvSDtHUuSBh4b0/VPa3YNi2Mc4BtVP5F0LpFZA='` — computed over the exact script bytes and verified identical in `index.html`, `dist/index.html`, and the Tauri CSP (ADR‑040/8S.1 lineage). `style-src 'unsafe-inline'` remains, matching the Tauri policy.

## Verification

`scripts/verify-hardening-followup-8x.mjs` extended 62 → **68/68**: static gates for all three items; live dev :3113 — spoofed `x-forwarded-host: evil.example.com` ignored by `/api/billing/config` (webhook URL carries no spoofed host); live prod :3114 with `STRIPE_WEBHOOK_SECRET` set — a **valid plain-HMAC** signature is refused 401 while a real `t/v1` signature over the same bytes is accepted 200. Full regression: **44/44 suites green, 0 failures**; `node --check` clean.

## Consequences / deferred (by plan)

- Deployments behind Caddy must keep `TRUST_PROXY=1` (already in `docker-compose.yml`) for forwarded headers to be honored; `APP_BASE_URL` remains the deterministic override.
- `server/index.mjs` is now ~10,100 lines. Splitting it into route modules was noted in the re-audit but deliberately **not** bundled with security fixes — it is a behavior-preserving refactor that deserves its own wave with the full battery as guardrail.
- Unchanged bounds: Tauri `cargo check` on a Rust machine (9D); Chargily live keys + one real payment (9E); PG runtime/RLS (#14).
