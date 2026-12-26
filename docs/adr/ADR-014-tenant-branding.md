# ADR-014 — Tenant Branding: Own Logo / Name / Color per Customer (Phase 8F)

**Status:** Accepted (owner request 2026-12-25: مدرسة النجاح، محل أمين للهواتف...)
**Date:** 2026-12-25

## Context

The platform hosts many independent businesses (schools, phone shops, clothing
stores...). Tenant *names* already existed per-tenant (`tenantSettings.brandName*`
shown in the sidebar via VipBrandStudio), but there was no **logo**, no **brand
color**, and printed documents showed only text fields — every shop looked the
same.

## Decision

**Each tenant owns its identity; the platform is a small "powered by" badge:**

1. **Settings fields** (in the existing per-tenant `tenantSettings`, saved via
   `PUT /api/settings`): `logoDataUrl` (raster data URL PNG/JPEG/WebP, ≤512KB,
   stored server-side after validation — SVG/HTML/oversize → 400) and
   `primaryColorHex` (`#RRGGBB` validated). Existing brand fields
   (`brandNameAr/Fr/En`, taglines, store NIF/RC/address) unchanged.
2. **RBAC**: logo/color/name changes are *brand overrides* → `org.manage`
   (owner/admin/founder) only; viewers get 403. Additionally the settings
   endpoint now **requires a real session token (401)** — a pre-existing hole
   was found by the 8F suite: the demo fallback in `authorizeRequest` allowed
   an unauthenticated request carrying another tenant's id to rewrite its
   brand. Fixed in this wave.
3. **Unified brand mark** (`TenantBrandMark`): uploaded logo if set, else a
   monogram tile (first letter of the tenant's name in its brand color, navy
   default). Applied in:
   - **Sidebar** — tenant logo/name primary, "EL GOLEA CLOUD • VIP" as the
     small powered-by chip;
   - **Retail invoices** — logo in thermal-80mm and A4 headers, tenant
     tagline as the receipt footer;
   - **School printable sheets** — school logo above the school name.
4. **Brand Studio UI**: logo upload (client-side downscale to ≤256px PNG),
   remove-logo, color picker + hex input, live preview — saved through the
   same audited settings endpoint. Tenant isolation is structural (settings
   are keyed by tenant from the session token): one shop's branding can
   never leak into another's documents.

## Consequences

- No PG schema change (v11, 41/38); branding lives in tenant settings JSON
  (store-level), with the same tenant-isolation guarantees as the rest of
  the settings surface.
- Verified by `scripts/verify-tenant-branding-8f.mjs` (27/27) in the
  **567/567** regression: save/load round-trip, cross-tenant isolation,
  400s for HTML/SVG/oversize logos and bad colors, 403 for viewers,
  unauthenticated hijack blocked, logo clearing restores monogram fallback.
- Future: per-tenant favicon/PWA icon (manifest is static today) and logo
  on Flutter/Tauri shells via `/api/mobile/config` branding payload.
