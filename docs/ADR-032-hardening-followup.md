# ADR-032 — Second Security Audit Hardening (Wave 8X, disposition of the 12-item audit)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** owner-supplied second security audit (4 High, 5 Medium, 3 Low). Every claim was re-verified against current code before fixing; all 12 were valid as stated.

## Context — audit disposition

All twelve findings were confirmed present in code:

| # | Severity | Finding | Status |
|---|----------|---------|--------|
| 1 | High | SSRF: AI/notify provider URLs checked only for protocol; a saved URL could point at `169.254.169.254` or internal hosts | Fixed (see Decision) |
| 2 | High | Provider API keys / SMTP passwords stored plaintext in `store.json` | Fixed |
| 3 | High | PostgreSQL TLS used `rejectUnauthorized: false` unconditionally | Fixed |
| 4 | High | Stripe webhook compared a legacy plain-HMAC with no replay window | Fixed |
| 5 | Medium | Offline-license signing secret hardcoded in source (`offlineLicense.mjs`) | Fixed |
| 6 | Medium | Login throttle keyed on `X-Forwarded-For`; rotating the header bypassed it | Fixed |
| 7 | Medium | No JWT revocation (role change / password change did not kill existing tokens); web token in `localStorage`; Flutter token in `SharedPreferences` | Fixed (server) / Fixed (Flutter) / Deferred (web cookies) |
| 8 | Medium | Tauri `csp: null` | Fixed |
| 9 | Medium | Audit trail capped at 400 in-memory records, oldest silently dropped | Fixed |
| 10 | Low | Flutter demo credentials prefilled; HTTP API default | Fixed |
| 11 | Low | Flutter sync queue deleted ops without checking server receipts | Fixed |
| 12 | Low | Caddy served no CSP/HSTS headers | Fixed |

## Decision (Wave 8X)

- **SSRF guard (`server/providerUrl.mjs`, new):** two layers. *Syntax layer* at save time — http/https only, no URL credentials, blocked metadata hostnames (`metadata.google.internal`, `metadata`), IP-literal classification covering IPv4 private/loopback/link-local/CGNAT/multicast/reserved plus IPv6 loopback/unique-local/link-local/multicast/**IPv4-mapped** (both dotted and Node-normalized hex forms), with the bracket-stripping Node's URL parser requires for IPv6 hosts. *DNS layer* at send time — every hostname is resolved and every resulting address re-classified before the fetch, defeating DNS rebinding to private space. All provider fetches use `redirect: 'error'` (a 3xx can no longer bounce a request inward). Policy: loopback allowed in development only (local Ollama workflows); private ranges refused unless the operator explicitly sets `ALLOW_PRIVATE_PROVIDER_URLS=true`. Wiring covers `aiProvider.mjs` and `notifyProvider.mjs` (incl. the Twilio call site).
- **Secrets at rest (`server/secretsCrypto.mjs`, new):** AES-256-GCM in an `enc1.<iv>.<tag>.<ciphertext>` envelope under `SECRETS_ENCRYPTION_KEY` (64-hex raw key, or any passphrase SHA-256-derived). Provider secrets encrypt on save and decrypt only at use/masking; legacy plaintext values decrypt transparently and re-encrypt on next save. **Production refuses to save provider secrets at all when `SECRETS_ENCRYPTION_KEY` is unset** (fail closed, like 8T's session-secret rule). The local starters (`start-local.sh/.bat`) persist a generated key as line 2 of `.local-secret`; `.env.example` documents it. (Encrypted-at-rest protects the store file; the key itself must be backed up with the deployment — losing it means re-entering provider keys.)
- **PostgreSQL TLS (`server/pg-store.mjs`):** remote connections verify certificates by default (`rejectUnauthorized: true`); `PG_SSL_REJECT_UNAUTHORIZED=false` is now an explicit, documented opt-out, and `PG_SSL_CA` accepts PEM content or a path for private CAs. Loopback connections stay plaintext as before.
- **Stripe signature (`server/billing.mjs`):** real `t=…,v1=…` scheme — HMAC-SHA256 over `${timestamp}.${rawBody}` with a 300-second replay tolerance; the route prefers the `v1=` scheme whenever present. The legacy plain-HMAC path remains only for sandbox/test compatibility and is never preferred when a Stripe-style header arrives.
- **Offline-license secret (`server/offlineLicense.mjs`):** the hardcoded fallback secret is removed. Production throws without `OFFLINE_LICENSE_SECRET`/`SESSION_SECRET`; development uses a per-process ephemeral secret (cross-process verification then requires the env secret — the production path, proven in the suite). The 8D suite was amended accordingly: it no longer depends on a shared hardcoded secret.
- **Login throttling (`server/auth.mjs`, `server/index.mjs`):** `trust proxy` now defaults to **0 hops** — `X-Forwarded-For` is ignored unless the operator sets `TRUST_PROXY` (docker-compose sets `1` for the bundled Caddy). Rate limiting is dual-dimension: per-IP (10 failures/10 min) **and** per-email (30 failures/10 min, email-only tier) — rotating IPs or spoofing headers no longer bypasses the lockout.
- **Session revocation (`server/auth.mjs`, `server/index.mjs`):** per-user `tokenVersion` (default 1, persisted) minted into every token as the `tv` claim; verification rejects stale versions. Bumped on password change, member role change, and member deletion — a demoted member's existing token dies immediately (live-proven). New `POST /api/auth/change-password` (verifies current password, rotates hash, bumps version, audits).
- **Audit durability (`server/audit.mjs`):** append-only JSONL sidecar `<DATA_DIR>/audit-log.jsonl` (date-suffixed rotation at ~25 MB) in addition to memory; in-memory cap raised 400 → `AUDIT_MEMORY_CAP` (default 5000) so the in-process view no longer silently truncates. The sidecar is runtime data and git-ignored.
- **Tauri CSP (`src-tauri/tauri.conf.json`):** `csp: null` replaced with a restrictive policy; the one legitimate inline script (theme bootstrap in `index.html`) is allow-listed by its computed SHA-256 hash rather than `'unsafe-inline'`.
- **Caddy headers (`Caddyfile`):** CSP + HSTS added alongside the existing security headers.
- **Flutter (`mobile/`):** tokens move to `flutter_secure_storage` (Keychain/Keystore) with one-time migration from `SharedPreferences` and deletion of the old copy; demo-credential prefill is gated to debug builds (`kDebugMode`); release builds throw unless the API URL is HTTPS (loopback/emulator exceptions for local dev); the sync queue drains **by server receipt** — only `applied`/`duplicate` ops are deleted, `failed` ops stay queued and are exposed via `lastFailures` instead of vanishing.

## Verification

`scripts/verify-hardening-followup-8x.mjs` — **62/62**: static wiring checks for all 12 items; unit checks for the cipher (round-trip, random IV, wrong-key fail-closed), SSRF classification (metadata IP, loopback, RFC1918, IPv4-mapped IPv6, dev-loopback allowance, explicit private opt-in), the Stripe `t/v1` scheme (valid / tampered / stale), and license-secret fail-closed behaviour; live dev-server scenario proving secrets encrypt at rest (plaintext absent from `store.json`, `enc1` present), SSRF saves refused, role-change token revocation, XFF-rotation-proof throttling (10×401 → 429 despite rotating headers), change-password revoking prior tokens, and the audit JSONL sidecar; live production scenario proving loopback/private provider URLs are refused at save and secrets are encrypted with a configured key. Full regression: **1292 assertions across 35 suites, all green**.

(One real bug was caught mid-wave by the suite: Node's URL parser normalizes `::ffff:127.0.0.1` to hex `::ffff:7f00:1` and keeps brackets around IPv6 hosts — both forms are now classified correctly.)

## Deferred / accepted residuals

- **Web token storage:** the web still keeps the JWT in `localStorage`. Server-side revocation (this wave) bounds the blast radius, but the full fix — HttpOnly cookies with CSRF protection — is a deliberate follow-up, not done here. Do not claim otherwise.
- **Flutter is statically edited only:** this sandbox has no Dart SDK, so `mobile/` changes are **not compiled or analyzed** here. The owner must run `flutter analyze` / a device build before shipping a mobile release.
- **Audit sidecar is local disk:** it survives process restarts and the 400-record truncation, but shipping logs off-box remains an operational step, as does backing up `SECRETS_ENCRYPTION_KEY` (see above) — and a lost key means provider secrets must be re-entered.
- Unchanged honest bounds: runtime store is still `data/store.json` (PostgreSQL remains mirror/migration target, #14); empty-database PostgreSQL execution remains unverified in this environment; money is still float-based; no `FORCE ROW LEVEL SECURITY` until PG is the operational store.
