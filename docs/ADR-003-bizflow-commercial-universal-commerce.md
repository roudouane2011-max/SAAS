# ADR-003: BizFlow Commercial Core & Universal Commerce / Shops Suite (Phase 3)

- **Status**: Accepted & Implemented (Phase 3)
- **Date**: 2026-12-25
- **Context**: Following owner approval of Phase 3 (*BizFlow Commercial Core*), the domain scope was explicitly expanded to cover **restaurants & cafés (المطاعم)**, **clothing & fashion stores (محلات الملابس)**, **pastry & sweet shops (محلات الحلويات)**, **grocery & hardware retail (الخردوات والبقالة)**, **electronics, cosmetics, wholesale distribution**, and **custom arbitrary shops (كل أنواع التجارة والمحلات)**.

## Decisions

1. **Adaptive 9-Vertical Commerce Engine (`src/lib/commerceVerticals.ts` & `server/commerce.mjs`)**:
   - Supported verticals: `restaurants`, `clothing`, `pastry`, `grocery`, `hardware`, `electronics`, `cosmetics`, `wholesale`, `custom_shop` (plus `all_commerce`).
   - Each vertical provides tailored product attributes, measurement units (plate/portion, piece, kg, box, meter, carton, pallet), starter catalogs auto-seeded on registration or vertical switching, and custom shop name + custom product field label for `custom_shop`.

2. **Unified Multi-Item POS Terminal & Adaptive Checkout**:
   - `POST /api/retail/sale` supports both single-item (backward compatible) and multi-item cart payloads (`items[]`).
   - Vertical-specific workflows:
     - **Restaurants**: `tableNumber`, `orderMode` (`dine_in`, `takeaway`, `delivery`, `table_service`), `kitchenNote`, `menuSection`, `prepMinutes`.
     - **Clothing**: `variantSize`, `variantColor`, SKU variants.
     - **Pastry / Grocery**: fractional quantities (`0.5` kg increments), `batchExpiry`, `barcode`, `wholesalePriceUsd`.
   - Payment methods expanded to `cash`, `cib`, `edahabia`, `card`, and `credit` (الآجل). Credit sales automatically increment the linked CRM client's `creditBalanceUsd`, with 1-click settlement in `VipClientsView`.
   - Supports instant **80mm Thermal Receipt** and **Official A4 Tax Invoice (NIF / RC)** printing.

3. **BizFlow Commercial ERP Flows (Quotes & Supplier Purchases)**:
   - **Quotes / Devis (`bizflow_quotes`)**: Full CRUD (`POST/PATCH/DELETE /api/bizflow/quotes`) + 1-click `POST /api/bizflow/quotes/:id/convert` to issue an official `FAC-xxxx` commercial invoice and atomically deduct inventory.
   - **Supplier Purchases (`bizflow_purchases`)**: `POST/DELETE /api/bizflow/purchases` (`ACH-xxxx`) with automatic stock restocking and cost-price update.
   - **Commerce Analytics (`GET /api/bizflow/commerce-summary`)**: Top-selling products, payment breakdown, inventory valuation, gross/net profit, open quotes/purchases, and client credit balance.

4. **PostgreSQL 16 + Drizzle ORM & Row-Level Security Expansion (Non-Destructive)**:
   - Added `bizflow_quotes` and `bizflow_purchases` tables to `server/schema.pg.mjs` and `database/schema.sql` with `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` and `tenant_isolation_quotes` / `tenant_isolation_purchases` policies (**14 tables, 11 RLS policies** total).
   - Additive v4 → v5 migration in `server/db.mjs` preserves all existing VIP data without deletion or reset.
   - Legacy **EL NAJAH SCHOOL** server remains completely isolated and untouched.

## Consequences

- Every tenant across all 9 commerce verticals gets an adaptive POS, inventory catalog, quotes, supplier restocking, CRM credit tracking, and strict server-side RBAC / tenant isolation (`403` on cross-tenant tampering).
- Verified via automated functional test suites: **79/79 passing assertions** (32 Phase 1 + 18 Phase 2 + 29 Phase 3).
