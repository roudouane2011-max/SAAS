# ADR-036 — EL GOLEA DEV Customer Account (Wave 9B)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** second wave of the owner-approved EL GOLEA DEV model (9A storefront shipped in ADR-034; storefront already mints real 14-day trial records in `programLicenses`). 9B gives the customer their account over those records. Builds on the 9A.1 Liquid Glass layer (born glassy).

## Decision (Wave 9B)

- **Tenant-scoped read model** (`server/storefront.mjs`): `listTenantLicenses(store, tenantId)` joins each license with its program record and computes read-time fields — `effectiveStatus` (a trial/active past `endsAt` reads `expired` without mutating the stored record) and `daysRemaining`. Served by `GET /api/storefront/my-licenses` (401 for guests) with the transfer limit advertised.
- **Device binding lifecycle**: `POST /api/storefront/licenses/:id/device` binds a device label (first bind only — a second bind answers 409 `device_already_bound`); `POST /api/storefront/licenses/:id/transfer` moves the binding, capped at `LICENSE_TRANSFER_LIMIT = 3` per license (the model's "عدد مرات النقل مضبوط لحماية الترخيص"), each transfer counted + timestamped. Another tenant's license answers 404 (no existence leak). All actions audited (`storefront.device_linked`, `storefront.device_transferred`).
- **Account UI** (`MyProgramsView`, NavTab `my_programs`, Sidebar «حسابي — برامجي وتراخيصي»): guest lock panel (existing sign-in gate); greeting with org name; expiring-trial banner (≤6 days) routing to the store; **برامجي** glass cards (status badge, trial progress bar against the 14-day window, device/version/expiry lines, Buy/Renew → store, honest installer note, Bind/Transfer sheet with live count); **أجهزتي** (bound devices derived from licenses); **فواتيري** (active licenses — honestly empty until 9E purchases exist); **التحميل والتحديثات** (per-program rows; the download button states plainly that the signed installer arrives with 9D — no fake downloads).
- **Honesty preserved end-to-end**: trials are real records; purchases are not fabricated (9E flips `status` on the same record); installer delivery is 9D. The account is useful the moment a trial exists, before any payment infrastructure.

## Verification

`scripts/verify-customer-account-9b.mjs` — **45/45**: static wiring; unit rules (join + computed expiry, per-tenant isolation, label/order/limit errors, binding untouched after a refused transfer); live :3118 scenario — guest 401, founder trial → own-license visibility, retail blindness + cross-tenant bind 404, empty-label 400, link 200 → re-link 409 → three transfers counted live → fourth refused 409 at the limit with the binding intact, audit persisted. Full regression: **1471 assertions across 39 suites, all green**; `tsc` + build clean.

## Consequences / deferred (by plan)

- **9C** owner console reads the same `programLicenses` (KPIs, expiring-trials feed, price/version editing of `storePrograms`, manual issue for cash-on-install sales).
- **9D** desktop activation consumes `deviceLabel` semantics (Tauri sign-in binds/validates; signed installer delivery replaces the honest placeholder).
- **9E** payments flip trial → active on the same record (invoices section then populates from real purchases).
- Transfer limit (3) and trial length (14d) are constants in `storefront.mjs`, owner-tunable in 9C via the same records.
- Unchanged bounds: `store.json` runtime (PG mirror #14); sample prices until owner-priced.
