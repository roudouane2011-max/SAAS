# ADR-048 — Mega-View Internal Splits, Wave 13B (commerce + LaunchCenter rest)

**Status:** Accepted · **Date:** 2026-12-26 · **Supersedes:** none · **Context:** Wave 13A (ADR-047) split the two platform mega-views with the rule "state stays in the parent, sections are verbatim presentational children with explicit props". Wave 13B applies the same rule to the commerce mega-views and LaunchCenter's remaining sections, completing the owner-selected mega-view program.

## Decision (Wave 13B)

- **`CommerceProHubView` 1,591 → 506**: five tab components under `src/components/commerce/proHub/` (`PosTab`, `FlexyPhonesTab`, `FashionTab`, `ElectroCcpTab`, `BooksZakatTab`). The tabs call `api.*` inline via the parent's `runAction`, so children receive `runAction` + their form states/setters + derived lists; parent keeps header, KPI strip, sub-navigation, all state.
- **`RetailPosSuiteView` 1,659 → 861**: five components under `src/components/commerce/retail/` (`PosTab`, `CatalogTab`, `QuotesPurchasesTab`, `AnalyticsTab`, `PrintInvoiceModal`) plus `verticalIcon.tsx` (the `renderVerticalIcon` helper) and `posTypes.ts` (`CartLine` + the four form-state interfaces extracted from the inline `useState` initializers; parent generics now reference them). Parent keeps hero, vertical selector, KPI strip, sub-tab navigation, and all state/handlers.
- **`LaunchCenterView` 1,320 → 675**: the remaining five sections extracted under `launch/` (`PilotsSection`, `NotifyGatewaySection`, `PwaSyncSection`, `AiCompanySection`, `FinanceSection`), joining the four from Wave 13A. The parent is now state + data loading + section composition only.

## Verification

`npx tsc --noEmit` clean; `npm run build` clean with the entry bundle unchanged (~322 kB — relocation only). **`npm run verify`: 44/44 suites passed.** One suite grepping `RetailPosSuiteView.tsx` (8f) now reads the `readWithDir` aggregate; the LaunchCenter suites from 13A needed no change (the aggregate already covers the whole `launch/` directory).

## Consequences / deferred (by plan)

- Mega-view program complete: every view over ~1,500 lines is now a composing parent (≤ ~900 lines) over verbatim section components. New sections follow the same pattern.
- Unchanged bounds: Tauri `cargo check` on a Rust machine (9D); Chargily live keys + one real payment (9E); PG runtime/RLS (#14).
