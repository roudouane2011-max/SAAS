# ADR-019 — Customer Pricing Page: Product Catalog, Basic vs Premium (Phase 8K)

**Status:** Accepted (owner request 2026-12-25: customer picks a product and sees ALL features of Basic vs Premium; "if you have a better suggestion, tell me")
**Date:** 2026-12-25

## Context

8J built the pricing *engine* (HQ side). Nothing customer-facing showed what a
subscription actually includes. The owner asked for the classic experience —
pick a product, see every Basic and Premium feature — and invited a better
idea than a plain two-card layout.

## Decision (the better suggestion, implemented)

1. **Product catalog** (`PRODUCT_CATALOG` in `server/pricing.mjs`): 5 products
   (retail/bookstores, schools, accounting, clinics, all-in-one), each with
   **Basic + Premium** tiers mapped to existing `PLAN_LIMITS` planCodes —
   prices and limits stay single-sourced in `rbac.mjs` (Basic retail = STARTER
   3,900 DZD/mo; Premium = VIP_RETAIL 12,500/mo …). Catalog values are
   tunable in one place; the owner's 10,000 DZD/year example remains available
   as a custom-base quote.
2. **Superset rule**: every feature included in Basic is included in Premium;
   Premium adds premium-only features (priority support, custom domain,
   offsite backup). Features tied to the 8J add-ons render as clickable
   **+N% add-on chips** in the table (both tiers) — models stay coherent.
3. **Comparison table, not two isolated cards** (the "better suggestion"):
   limits rows (users/branches/invoices) + every feature row with ✓ / — /
   add-on chip per tier, tier cards with monthly/yearly toggle on top.
4. **Live totalizer**: chosen tier + add-on chips + optional promo code →
   itemized monthly/yearly totals from the public quote endpoint (same math
   as HQ, `POST /api/pricing/quote`). Clicking an add-on chip in the table
   toggles it in the totalizer.
5. **Smart advisor** (`recommendPlan`, `POST /api/pricing/recommend`):
   declared needs (users/branches/invoices + wished add-ons) → cheapest tier
   that fits, with bilingual *reasons* and an honest warning when even the
   top tier only partially fits. Deterministic, pure, unit-tested.
6. **Public read-only endpoints** (`GET /api/pricing/products[/:key]`, quote,
   recommend): no PII, no mutations, no session required — prospect-facing by
   design; promo validation returns only the computed discount. HQ surfaces
   stay guarded (existing 8J rules unchanged).

## Consequences

- Verified by `scripts/verify-pricing-page-8k.mjs` (**30/30**): catalog
  integrity (5×2 tiers, superset + limit monotonicity on every product),
  advisor cases (tiny→Basic 3,900; growth+zakat→Premium 13,125; oversized→
  honest warning), public HTTP (200 unauthenticated, 404s/400), HQ promo
  interop (WELCOME10 → 3,510), guards intact, frontend wiring. Full
  regression **743/743 across 22 suites**.
- Schema stays **v11 (41/38)** — catalog is code, not store data.
- Sidebar gains «الأسعار والمزايا» (pricing tab) next to Plans & Billing.
- Future: subscribe CTA deep-links into checkout with product+tier prefilled;
  annual-discount badge if HQ decides yearly < 12×monthly.
