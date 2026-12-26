# ADR-043 — Split server/index.mjs into Route Modules (Wave 11)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** after Wave 10.1 the re-audit noted `server/index.mjs` at ~10,100 lines / 253 registrations — every wave since Phase 1 had appended routes to one file. The split was deliberately deferred out of the security wave (ADR‑042) so it could be judged purely as a behavior-preserving refactor, guarded by the full 44-suite battery plus the CI gate (Wave 10).

## Decision (Wave 11)

- **Verbatim section extraction**: the 24 banner-delimited sections of `index.mjs` moved word-for-word into `server/routes/*.mjs`, each wrapped in `registerXRoutes(app, ctx)` and mounted from `index.mjs` in the **original registration order**. No handler body was edited; the extraction script proved a reconstruction invariant (preamble + sections + boot ≡ original file, minus the three relocated blocks) and a registration-count invariant (248 `app.*` registrations before and after) before writing anything.
- **Shared surface via one ctx object**: preamble helpers/state (`authorizeRequest`, `buildHydratedResponse`, `provisionNewOrganization`, `getBaseUrl`, `getClientIp`, `pushActivity`, `assertSameTenantOrHq`, `getOrgApps`/`isOrgAppEnabled`/`assertAppProvisioned`, `buildOrgOverview`, `buildSyncPlatformOverview`, `enqueueBackgroundMutation`, `isAllowedOrigin`, `PORT`/`HOST`/`IS_PROD`/`ROOT_DIR`/`__dirname`/`TRUST_PROXY_HOPS`/`CORS_EXTRA_ORIGINS`, entitlement-middleware constants) are handed to route modules through `routeCtx`; each module destructures only the names it references (auto-detected). Library imports are re-declared per module from the same `server/*.mjs` sources — `index.mjs` keeps its full import block for its own preamble/boot code.
- **Three definitions relocated to the preamble** (function-declaration hoisting makes position irrelevant): `requireAiCompanyHq` (used by AI-company, storefront-settings, entitlement-admin, owner-console, AI-provider and pricing routes) and the billing activation pair `activateProgramPurchaseTx` + `activatePaidTransaction` (used by storefront purchase and billing webhooks alike). Section-local helpers (`handleStorefrontDeviceAction`, `requireNotifyHq`, `requireDevCenterHq`, `handleAutoPartsError`, `requirePricingSession`, `handleImeiCheck`, `MOBILE_MODULE_MAP`, `CCP_DURATION_RATES`) moved with their sections — verified no cross-section references exist.
- **Boot and middleware stay home**: app creation, CORS/JSON/security-headers/mutation-queue/entitlement middleware, the AI scheduler, Vite/static serving and `listen` remain in `index.mjs` (now 1,381 lines). The only mutable module state (`mutationQueue`) never leaves the preamble.
- **Suites follow the code**: the 15 suites that statically read `server/index.mjs` now read the aggregate source (`index.mjs` + the 24 route modules in mount order) through the same assertion bodies — one mechanical line per suite, no assertion weakened or removed.

## File map (mount order)

`auth-orgs` (843) · `marketplace` (1,074) · `notify-gateway` (90) · `sync-mobile` (130) · `ai-platform` (262) · `storefront` (360) · `entitlement-admin` (110) · `owner-console` (85) · `ai-provider` (96) · `notify-provider` (107) · `dev-center` (59) · `auto-parts` (176) · `pricing` (380) · `heritage-commerce` (1,129) · `heritage-clinic` (425) · `heritage-delivery` (304) · `heritage-bookstore` (303) · `heritage-school` (572) · `billing` (238) · `verticals` (638) · `bizflow-erp` (925) · `accountants` (253) · `clinics-extra` (109) · `ops` (145).

## Verification

`node --check` clean on `index.mjs` + all 24 modules; boot smoke across sections (health, founder login, state classification, public storefront catalog, billing config webhook URL, entitlement inventory) all 200. **Full regression: 44/44 suites green, 0 failures** — identical to the pre-split run, including the Phase‑1 lifecycle suite and the Wave‑10.1 prod webhook proofs. `tsc` + build clean (frontend untouched).

## Consequences / deferred (by plan)

- Future waves register new route groups as new modules (or extend the owning module) instead of appending to `index.mjs`; new suites should read the aggregate source like the updated 15.
- The preamble still holds ~1,380 lines (imports, middleware, hydrated-state builders, provisioning, scheduler, boot). A further pass could move `buildHydratedResponse`/`provisionNewOrganization` into domain modules — deferred until a wave actually touches them.
- Unchanged bounds: Tauri `cargo check` on a Rust machine (9D); Chargily live keys + one real payment (9E); PG runtime/RLS (#14).
