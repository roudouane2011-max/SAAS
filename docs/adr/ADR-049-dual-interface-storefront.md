# ADR-049 — Dual Interface: Public Storefront + Control Plane (Wave 14A)

**Status:** Accepted · **Date:** 2026-12-26 · **Supersedes:** none · **Context:** The owner wants the platform presented as **two interfaces over one deployment**: (1) a private control plane for HQ, and (2) a public showcase where visitors browse products/pricing, customers activate licenses, and programs are downloaded. Owner decisions (2026-12-26): hybrid audience (public browsing, login-gated downloads/activation), downloads hosted on the same server, live Chargily payment (keys are an owner step), and **two domains** — showcase on the apex, control plane on `cloud.*`. `api.elgoleadevl.com` (DeveloperCenter V2, the live PhonePro/license backend) is explicitly out of scope and was verified untouched after the `cloud.*` tunnel went live.

## Decision (Wave 14A)

- **Host-based mode** (`src/lib/hostMode.ts`): `elgoleadevl.com` / `www.elgoleadevl.com` → `storefront`; a `/store` path prefix forces storefront on any host (preview/dev); everything else (incl. `cloud.*`) → `platform`. The same container/tunnel serves both hostnames; only the frontend composition changes.
- **Guests see the storefront, members see the platform**: in `App.tsx`, storefront mode renders `StorefrontView` only while unauthenticated; authenticated sessions always land in the platform shell. The crossover is the existing login gate/auth modal (`forcePlatform`), so there is exactly one account system and one RBAC — no second identity store.
- **`StorefrontView`** (`src/components/storefront/`, lazy chunk) reuses the already-public surface instead of duplicating it: `GET /api/storefront/programs` (catalog, prices, trial days), `GET /api/storefront/settings` (sales WhatsApp/phone, testimonials), and the embedded Phase-8K `PricingView` (comparison, add-ons, promo quote, advisor). Purchase/download CTAs cross over to login — enforcement lives server-side as before.
- **No server changes in 14A**: the public endpoints and SPA fallback (`/store` → index.html) already existed.

## Verification

New suite `scripts/verify-storefront-dual-mode-14a.mjs` (host rules + App integration source asserts; live unauthenticated programs/settings/SPA checks): green. **`npm run verify`: 45/45 suites passed** (44 + 14A). `tsc` clean; entry bundle unchanged (~323 kB — StorefrontView is a separate lazy chunk, 12.6 kB).

## Consequences / deferred (by plan)

- **Wave 14B**: downloads system — owner uploads versioned installers from the control plane onto this server; customer downloads gated by license/purchase (short-lived signed links), checksums shown.
- **Wave 14C**: Chargily live go-live — owner's live keys + webhook + one real payment, then activation-on-payment verification.
- **DNS/ops (owner side, parallel)**: point the apex/`www` hostnames at the same tunnel/server; `cloud.*` remains the control plane. `api.*` (DeveloperCenter V2) stays untouched.
- Public pages are client-rendered (existing SPA); dedicated SEO prerendering is a later option if the showcase needs search indexing.
