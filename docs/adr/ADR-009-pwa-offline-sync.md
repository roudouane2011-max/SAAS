# ADR-009 — PWA Installable + Offline-First Sync (Phase 8A)

**Status:** Accepted (owner decision 2026-12-25: `pwa_offline` first)
**Date:** 2026-12-25

## Context

Owner vision: the customer picks a program in the platform, **downloads it to his
device, tries it, subscribes if he likes it**; his shop data is stored **locally and
in the cloud**; a **mobile app** adapts to the purchased program type.

Legacy programs (see `docs/AUDIT-LEGACY-PORTFOLIO.md`) were Electron+SQLite desktop
apps. Rebuilding 6 separate installers would multiply support cost. The web platform
already runs as a single multi-tenant SaaS; making it installable + offline-first
delivers "download to device" with one codebase.

## Decision

**One installable app, modules activated by subscription** (not per-sector programs):

1. **PWA first** — `public/manifest.webmanifest` (`display: standalone`, icons 192/512
   any+maskable), `public/sw.js` service worker:
   - navigations: network-first → cached shell fallback (app works offline),
   - `/assets/*`, `/icons/*`: cache-first,
   - GET `/api/*`: network-first (fresh data, cache fallback),
   - mutations & `/api/auth/*`: **network-only** (never cached — never serve a stale
     auth response or a cached write).
2. **Local device database = IndexedDB queue** (`src/lib/offlineQueue.ts`,
   DB `elgolea-offline-v1`, store `ops`): operations queued on the device with a
   client-generated `clientOpId`, flushed in batches ≤50 on `online` event or manual
   sync; queue is only drained for operations the server acknowledged
   (`applied`/`duplicate`/`failed` all clear the op — failed ops stay visible as
   receipts server-side, never silently retried forever).
3. **Cloud = source of truth, device = operation log.** Server cores extracted from
   the live routes into `server/offlineSync.mjs` (`applyMarketQuickSale`,
   `applySchoolTuition`) so live and offline flows share ONE business logic.
   `POST /api/sync/push` (permission `sales.write`, token required → 401/403,
   batch 1..50) applies each op **idempotently**: receipt keyed by
   `(tenantId, clientOpId)` in `syncReceipts`; a retry returns the original receipt
   with `status: duplicate, deduped: true` — **stock is deducted exactly once**
   however many times the device retries. Tenant is bound from the session token,
   never from the payload. Every batch is audited with an outcome-specific
   action/status (`sync.push_applied`/success, `sync.push_partial`/partial,
   `sync.push_failed`/failed — refined in Wave 8U, ADR-029).
   `GET /api/sync/status` exposes per-tenant counts + recent receipts.

## Consequences / follow-ups

- No PG schema change (receipts are store-level; Schema stays v11, 41 tables/38 RLS).
- Offline license anti-piracy (grace period, e.g. 14 days) remains an open design
  point — not implemented in 8A.
- **8B (future):** Tauri desktop shell reusing the same web build + local SQLite.
- **8C (future):** Flutter mobile configured per purchased module.
- Verified by `scripts/verify-offline-sync-8a.mjs` (35/35) within the full
  regression of **439/439** across 12 suites.
