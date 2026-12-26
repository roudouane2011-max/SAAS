# ADR-046 — Frontend Organization (Wave 12C)

**Status:** Accepted · **Date:** 2026-12-26 · **Supersedes:** none · **Context:** Wave 12B (ADR-045) organized the server; the frontend still had a 2,561-line `src/types.ts`, a 1,665-line `src/lib/api.ts`, and 38 flat components in `src/components/`. Wave 12C applies the same mechanical, guardrail-verified treatment to the client sources.

## Decision (Wave 12C)

- **`src/types.ts` → barrel + 25 domain slices** (`src/types/<domain>.ts`): primitives, marketplace, tenant-auth, platform-ops, school, commerce, ai-builder, accounting, clinic, billing, commerce-pro, clinic-pro, delivery, market, school-pro, launch, notifications, sync, support-ai, storefront, providers, portal, autoparts, pricing, app-state. Declarations are moved verbatim by line range; cross-slice type imports are generated from the declaration map. The barrel re-exports all 180 names, so every existing `from '../types'` import is untouched.
- **`src/lib/api.ts` → facade + `core.ts` + 17 partials** (`src/lib/api/<domain>.ts`): shared plumbing (token state, `setAuthCredentials`, `buildHeaders`, `handleJson`, `reqJson`) moved verbatim to `core.ts` with exports widened; the `api` object's 227 method entries were segmented by a string/template-aware scanner (reconstruction invariant verified) into domain partials (`authOrgApi`, `commerceApi`, `commerceProApi`, `clinicApi`, `deliveryApi`, `marketSchoolApi`, `storefrontApi`, `pricingApi`, …). The sole intra-object reference to the module-local `authToken` (the `getState` 401 check) now goes through an exported `getAuthToken()` accessor. The facade composes `{ ...authOrgApi, ... }` and re-exports `setAuthCredentials`, keeping `import { api } from '../lib/api'` source-compatible.
- **Components grouped by view area** (`git mv`, 38 files): `shell/` (Sidebar, Header, ExecutiveDashboard, SupportAiWidget), `identity/` (VipAuthModal, VipMemberModal, VipEmblem, TenantBrandMark), `organization/` (OrganizationAdminView, VipClientsView, CloudBillingTenantsView, VipBillingView, PricingView, SaasRoadmapView, SaasInvoiceModal), `commerce/` (RetailPosSuiteView, CommerceInstallmentsRepairView, CommerceInventoryManagerView, CommerceProHubView, BookstoreSupermarketProView), `verticals/` (SchoolsSuiteView, SchoolSaaSProView, ClinicsSuiteView, AccountingSuiteView, DeliveryWassalniView, AutoPartsView, MultiSectorHubView), `platform/` (MarketplacePortalView, AiBuilderStudioView, LaunchCenterView, DevCenterView, AiEngineeringView, DevStoreView, VipOperationsView), `portal/` (MyProgramsView, OwnerLicensingView, CustomerPortalView, VipBrandStudioView). 141 relative specifiers rewritten by resolution (including `App.tsx` lazy imports); sibling imports (`./VipEmblem` etc.) resolve across groups.

## Verification

`npx tsc --noEmit` clean; `npm run build` clean with entry bundle unchanged (~322 kB — relocation only, no behavior change). **`npm run verify`: 44/44 suites passed.** Fifteen suites that grep declarations/methods in `types.ts`/`api.ts` now read the aggregate via `scripts/_src-aggregate.mjs` (`readTypes()`/`readApi()` = barrel + slices, Wave 11 pattern); 57 root-relative component literals across 22 suites remapped to grouped paths; one suite's literal import-string assertion updated for the deeper `../../lib/offlineQueue` path.

## Consequences / deferred (by plan)

- New types/API methods land in their domain slices; barrels stay the import surface. New components land in their view-area folder.
- Internal decomposition of the mega-views themselves (e.g. `LaunchCenterView`, `RetailPosSuiteView`) remains deferred until a wave touches them.
- Unchanged bounds: Tauri `cargo check` on a Rust machine (9D); Chargily live keys + one real payment (9E); PG runtime/RLS (#14).
