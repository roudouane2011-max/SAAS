# ADR-020 — Annual Billing (×10) + Pricing-Page Checkout Intents (Phase 8L)

**Status:** Accepted (owner request 2026-12-25: "both together" — real purchase flow from the pricing page + annual discount with savings badge)
**Date:** 2026-12-25

## Context

8K's pricing page ended at a toast. The owner asked for both: (1) the
"Start subscription" button opening a real payment flow with the chosen
product/tier preselected, and (2) an annual discount (year = 10 months)
shown as a savings badge. A full checkout already existed
(`POST /api/billing/checkout` → Chargily/Stripe, sandbox when unconfigured,
activates the tenant plan on `paid`) — 8L extends it instead of duplicating.

## Decision

1. **Annual billing**: `ANNUAL_BILLING_MONTHS = 10` in `server/pricing.mjs`.
   `computeQuote.yearlyDzd` = monthly × 10 (what the customer actually pays
   per year), plus `yearlyGrossDzd` (×12) and `annualSavingsDzd` (×2 months)
   for display. Tier info exposes the same trio. **ARR stays monthly×12** in
   the finance summary — it is a run-rate metric, not billed revenue.
   Suites 8J/8K yearly assertions updated ×12→×10 (documented evolution).
2. **Checkout intents** (`store.checkoutIntents`, 30-min expiry): created from
   the pricing page via `POST /api/pricing/checkout-intent` (real session
   required; HQ tenant blocked 400; cross-tenant read/pay 403). The intent
   locks product/tier/add-ons/promo/period/gateway and the exact amount.
   Promo uses are consumed at **pay** time, not at intent creation.
3. **Payment**: `POST /api/billing/checkout` accepts `intentId` — validates
   ownership/status/expiry, charges the intent's exact `amountDzd` through
   the existing Chargily/Stripe path, and on `paid` applies the intent
   (`applyIntentToTenant`: planCode via existing activation block, add-on
   keys, promo) + audits `pricing.subscription_activated` alongside the
   existing `billing.checkout_paid`. In sandbox (no gateway keys) the
   gateway reports `paid` in sandbox mode — activation is real but labeled
   with the transaction's mode; with live keys, webhooks settle it.
4. **UI**: PricingView CTA creates the intent and navigates to Billing;
   VipBillingView shows pending-intent cards (own intents fetched on mount)
   with a Pay button wired to the same endpoint. Savings badges
   ("وفّر … — شهران مجاناً") appear on tier cards, in the totalizer, and in
   the HQ quote panel.

## Consequences

- Verified by `scripts/verify-checkout-annual-8l.mjs` (**30/30**): annual math
  (13,750/mo → 137,500/yr billed, 27,500 saved), intent lifecycle
  (monthly→STARTER applied, yearly→VIP_RETAIL+installments 13,750 applied),
  double-pay 400, cross-tenant 403s, HQ-purchase 400, audits, frontend
  wiring. Full regression **773/773 across 23 suites**.
- Schema stays **v11 (41/38)**; `checkoutIntents` is a store collection.
- Legacy seed-plan yearly DZD in `/api/billing/checkout` (×0.8×12) is
  untouched — catalog annual billing (×10) governs the pricing-page path.
- Price *levels* (Basic/Premium amounts) remain owner-tunable in
  `PLAN_LIMITS`/`ADDON_CATALOG`; the owner's 10,000 DZD/year shop example
  maps to a 1,000/mo Basic if they choose to set it.
