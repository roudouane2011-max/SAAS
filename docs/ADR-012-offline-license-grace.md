# ADR-012 — Offline License: 7-Day Grace Period (Phase 8D)

**Status:** Accepted (owner decision 2026-12-25: grace = **7 days only**)
**Date:** 2026-12-25

## Context

The owner vision is "download → try → subscribe". A downloaded device must be
able to work offline (8A/8B/8C queues), but an indefinite offline copy would
defeat subscription. Earlier drafts suggested 14 days; the owner fixed the
grace at **7 days**.

## Decision

**Signed 7-day offline license, enforced on-device, renewed online:**

1. **Issuance** — `POST /api/sync/license` (authenticated session → 401): the
   server issues an HMAC-SHA256-signed token `elglic1.<payload>.<signature>`
   binding `{tenantId, userEmail, role, subscriptionStatus, issuedAt,
   expiresAt = issuedAt + 7d}`. Secret resolution:
   `OFFLINE_LICENSE_SECRET` → `SESSION_SECRET` → dev fallback (same pattern as
   `server/auth.mjs`). Issuance is audited (`sync.license_issued`).
2. **Device semantics** (`src/lib/offlineLicense.ts` + Flutter/Tauri parity):
   - License activates at first issuance (login/app start auto-refreshes when
     online); stored in device storage (`elgolea-offline-license-v1`).
   - **valid / expiring (≤2 days left):** offline queueing allowed.
   - **missing:** allowed (pre-activation), activation attempted opportunistically.
   - **expired:** NEW offline operations are blocked
     (`OFFLINE_LICENSE_EXPIRED` thrown by the queue guard). Already-queued
     operations are **never deleted** — they sync after renewal.
   - Renewal: any online moment (app start, manual "Renew License" in the
     Launch Center 8A panel) re-issues a fresh 7-day window.
3. **Honest security boundary:** the license is an anti-casual-piracy / trial
   mechanism, not DRM. It is verified on-device; a tampered device clock can
   only extend the local grace UI. Server-side truth is unchanged — every
   sync push still requires `sales.write` + session + active subscription
   lifecycle, and tenant binding comes from the session token, never from
   the license payload.

## Consequences

- No PG schema change (v11, 41/38). `.env.example` documents
  `OFFLINE_LICENSE_SECRET`.
- Verified by `scripts/verify-offline-license-8d.mjs` (29/29) in the
  **522/522** regression: exact 604800000 ms window, tamper → `bad_signature`,
  day+8 → `expired`, tenant binding, audit trail, no secret leakage.
- Trial UX now has a hard edge: download → activate → 7 days offline-capable
  → reconnect to renew (or subscribe). Shorter grace than the 14-day draft,
  per owner decision.
