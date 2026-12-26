# ADR-011 — Flutter Mobile Configured by Purchased Modules (Phase 8C)

**Status:** Accepted (owner approval 2026-12-25: "continue with the next")
**Date:** 2026-12-25

## Context

Owner vision completes the device trio: the mobile app must be **configured
according to the purchased program type** — a bookstore phone should not show
school tuition screens, and vice versa. The sync contract already supports
mobile devices (`source: 'flutter'` whitelisted since 8B, ADR-010).

## Decision

**Server-authoritative module configuration, one Flutter app:**

1. **`GET /api/mobile/config`** (authenticated session required → 401): returns
   the signed-in tenant's *actual* subscriptions (`tenantAppSubscriptions` ⋈
   `appsCatalog`) mapped through a server-side `MOBILE_MODULE_MAP`:
   `app-pos-saas → pos_quick_sale [market_quick_sale]`,
   `app-school-saas → school_tuition [school_tuition]`,
   `app-booking-saas → clinic_agenda []`,
   `app-bizflow → business_dashboard []`,
   `app-ai-builder → ai_builder []`.
   Also advertises the sync contract (`source`, batch 50, paths, kinds).
2. **Flutter app** (`mobile/`): after login it fetches this config and builds
   its home **only from purchased modules**; a static fallback map
   (`lib/core/module_map.dart`) mirrors the server map for pre-fetch UI.
   Relevant operations are queued in **SQLite** (`elgolea-local.db`, table
   `sync_ops` — same schema as the Tauri desktop, ADR-010) and flushed to
   `/api/sync/push` in batches ≤50, automatically on connectivity restore.
   Restaurant-grade detail: an unacknowledged/failed flush **keeps the queue**;
   server idempotency makes retries safe (exactly-once).
3. **Screen scope:** POS quick-sale and school tuition are fully functional
   offline screens; clinic/business/AI modules open as read-only placeholders
   pointing at the web/desktop apps (their write flows stay in 8A/8B surfaces).

## Build (on a Flutter host — the sandbox has no Flutter/Dart SDK)

Platform glue (`android/`, `ios/`) is generated around the committed Dart code:

```bash
cd mobile
flutter create . --project-name elgolea_cloud_mobile
flutter pub get
flutter run                                    # emulator → http://10.0.2.2:3000
flutter run --dart-define=API_BASE_URL=https://api.elgoleacloud.dz
flutter build apk --release                    # / appbundle / ios
```

Details in `mobile/README.md` (Android INTERNET permission, iOS ATS note).

## Consequences

- No PG schema change (v11, 41/38). `bySource.flutter` is visible in
  `GET /api/sync/status` and the Launch Center 8A panel.
- Verified by `scripts/verify-mobile-sync-8c.mjs` (31/31) inside the
  **493/493** regression across 14 suites — including the key property:
  the retail tenant's config contains NO `school_tuition`, and the school
  tenant's config contains NO POS module.
- Device trio complete: PWA/IndexedDB (8A) · Tauri/SQLite desktop (8B) ·
  Flutter/SQLite mobile (8C) — one sync engine, PostgreSQL source of truth.
