# ADR-018 — Finance Economist & Offers Agents + Percentage Pricing Model (Phase 8J)

**Status:** Accepted (owner request 2026-12-25: finance/economics agent + offers/promotions agent; add-ons priced as % uplifts on a base price)
**Date:** 2026-12-25

## Context

8H shipped six deterministic agents. The owner asked for two more specialists
— one for **finance & platform economics**, one for **offers & promotions** —
and proposed the commercial model: a base program price (e.g. 10,000 DZD/year
for a simple shop) where extra features add percentages: installment sales
+10%, Zakat +5%, multi-warehouse +5%. The owner explicitly left the values
open ("I don't know the values, just the idea"), so the catalog below ships
with sensible starting values in ONE place (`server/pricing.mjs`) that HQ can
tune without touching agent code.

## Decision

1. **Pricing model** (`server/pricing.mjs`): 
   `monthly = plan base (PLAN_LIMITS.priceDzd) + Σ add-on amounts (% of base, additive) − promo (% off)`.
   Add-on catalog (starting values, owner-tunable): installment_sales +10%,
   zakat +5%, multi_warehouse +5%, loyalty +5%, multi_branch +15%,
   advanced_reports +10%, open_api +10%, hr_payroll +10%. Owner example check:
   10,000 base +10/+5/+5% = **12,000** (unit-tested).
2. **Per-tenant commercial state** (store-level, no schema change): 
   `tenant.addonKeys[]` (managed via `PUT /api/platform/tenants/:id/addons`)
   and `tenant.platformPromo {code, percent, appliedAt}`. Tenant monthly price
   is always *computed* from plan + add-ons − promo — never stored stale.
3. **Promo engine**: HQ creates codes (1–90%, validity 1–365d, optional max
   uses) via `POST /api/platform/promos`, toggles them, and applies them to a
   tenant (`POST /api/platform/promos/apply`, increments uses). Quote endpoint
   previews code discounts without consuming uses. All mutations audited
   (`pricing.promo_created/_toggled/_applied`, `pricing.addons_updated`).
4. **Finance Economist agent** (`finance-economist` / `finance_watch`): every
   cycle files a snapshot (MRR/ARR/ARPU, paying vs trial value, add-on revenue,
   promo cost, attach rates, top-tenant share) plus risk findings — past-due
   DZD at risk, revenue expiring ≤30d, ≥60% concentration.
5. **Offers & Promotions agent** (`offers-promoter` / `promo_watch`): files
   actionable campaign suggestions with exact numbers — trial conversions
   (suggests `TRIAL20`), win-backs (`WINBACK15`), add-on upsells by tenant
   industry (retail→installments…), and renewal of successful expired promos.
   Agents *suggest*; HQ creates codes (human-in-the-loop, like 8H findings).
6. **Surfaces** (all HQ-only, 401/403): `GET /api/platform/pricing/catalog`,
   `POST /api/platform/pricing/quote`, `GET /api/platform/finance`,
   `GET/POST /api/platform/promos`, toggle/apply, tenant add-ons PUT.
   Launch Center gains a Finance/Pricing/Promotions section: KPI cards,
   per-tenant table, add-on editor chips, quote calculator, promo manager.

## Consequences

- Verified by `scripts/verify-finance-promos-8j.mjs` (**49/49**): unit math
  (owner example 12000, promo 9600), guards (401/403), quote math
  (VIP_RETAIL +20% = 15,000/mo), promo lifecycle (create/dup/90% cap/toggle/
  apply/uses), tenant add-ons (school 14,500→17,400), finance totals
  (MRR 44,400 · ARR 532,800 · ARPU 14,800 on seed data), both agents'
  findings, audits. Full regression **713/713 across 21 suites**.
- The 8H suite's registry-size assertions moved 6→8 agents (documented there).
- Schema stays **v11 (41/38)**; `platformPromos` is a store collection.
- Next commercial steps (future waves): per-tenant billing periods (the quote
  already exposes yearly totals), self-serve checkout applying codes, and
  agent-suggested codes one-click-created from findings.
