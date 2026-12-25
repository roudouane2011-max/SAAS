# ADR-004: Phase 3 v2 Expansion — Bookstores, Wholesale, Installments, Advanced Inventory & Mobile Phones Sales/Repair

- **Status**: Accepted & Implemented (Phase 3 v2)
- **Date**: 2026-12-25
- **Context**: The owner requested expanding the BizFlow Commercial & Shops Suite (**EL GOLEA CLOUD**) to cover:
  - **المكتبات (Bookstores & Stationery)**
  - **محلات البيع بالجملة (Wholesale Stores & Distribution)**
  - **التقسيط (Installment Sales & Monthly Payment Plans)**
  - **إدارة المخزون (Advanced Multi-Branch Inventory Management & Stock Movements)**
  - **محلات بيع الهواتف وتصليحها (Mobile Phones Sales with IMEI/Warranty + Repair Workshop)**
  - **"وغيرها"** (seamlessly extensible within the same multi-tenant architecture).

## Decisions

1. **11-Vertical Adaptive Commerce Engine (`src/lib/commerceVerticals.ts` & `server/commerce.mjs`)**:
   - Added `bookstores` (المكتبات والقرطاسية — `isbn`, `authorOrBrand`, `wholesalePriceUsd`, starter book/stationery catalog) and `phones_repair` (محلات بيع الهواتف وتصليحها — `imei`, `warrantyMonths`, `authorOrBrand`, starter smartphones & spare parts catalog).
   - Upgraded `wholesale` (محلات البيع بالجملة والتوزيع والتقسيط — `wholesalePriceUsd`, `minWholesaleQty`, POS Wholesale Price toggle `useWholesalePrice`) and `electronics`.
   - All 11 verticals remain accessible from POS, `MultiSectorHubView`, `MarketplacePortalView`, and `VipAuthModal` (including 1-click isolated workspace creation).

2. **Installment Sales & Payment Plans (البيع بالتقسيط — `bizflow_installments`)**:
   - Supported both via dedicated contracts (`POST /api/bizflow/installments`, `POST /api/bizflow/installments/:id/pay`, `PATCH /api/bizflow/installments/:id`) and directly inside POS checkout (`POST /api/retail/sale` with `paymentMethod: 'installment'`, `downPaymentUsd`, `installmentsCount`, `firstDueDate`).
   - Tracks `ISL-YYYY-xxx` plan numbers, down payment (العربون), monthly installment amount, due date tracking, payment history (`cash`, `cib`, `edahabia`, `card`), automatic completion on zero balance, and bidirectional sync with CRM client `creditBalanceUsd`.

3. **Mobile Phone Sales & Repair Workshop (محلات بيع الهواتف وتصليحها — `bizflow_phone_repairs`)**:
   - Tracks mobile devices with `imei` and `warrantyMonths`.
   - Dedicated Repair Workshop (`POST/PATCH/DELETE /api/bizflow/repairs*`) issuing `REP-YYYY-xxx` work orders with client phone, device model, IMEI, fault description, repair fee, spare-part cost, advance deposit, repair warranty days, assigned technician, and optional linked spare-part SKU.
   - Visual workflow pipeline (`received` → `diagnosing` → `repairing` → `ready` → `delivered` → `cancelled`); transitioning to `delivered` automatically issues a `FAC-REP-xxx` commercial invoice for the net balance due, deducts the linked spare part from inventory, and logs an immutable audit event.

4. **Advanced Multi-Branch Inventory Management (إدارة المخزون الشاملة — `bizflow_stock_movements`)**:
   - New endpoints `GET /api/bizflow/inventory-summary` (cost/retail/wholesale stock valuation, low-stock & out-of-stock alerts, per-vertical breakdown, per-branch warehouse breakdown) and `POST /api/bizflow/inventory-movements` supporting 4 atomic movement types:
     - `in` (إدخال بضاعة + unit cost update + branch stock increment)
     - `out` (إخراج بضاعة / تالف with over-issue `400` guard)
     - `adjustment` (تسوية جرد مباشرة)
     - `transfer` (تحويل مخزني بين الفروع with strict tenant ownership check on both branches `fromBranchId` & `toBranchId`, keeping total org stock intact)
   - POS sales, supplier purchases, phone repair spare-part usage, and installment stock deductions all automatically append immutable stock movement records.

5. **PostgreSQL 16 + Drizzle ORM & RLS Expansion (Non-Destructive)**:
   - Added `bizflow_installments`, `bizflow_phone_repairs`, and `bizflow_stock_movements` tables with tenant indexes and RLS policies (`tenant_isolation_installments`, `tenant_isolation_phone_repairs`, `tenant_isolation_stock_movements`) in `server/schema.pg.mjs` and `database/schema.sql` (**17 tables, 14 RLS policies** total).
   - Additive v5 → v6 migration in `server/db.mjs` preserves all existing VIP data without deletion or reset.
   - Strict server-side RBAC (`sales.write`, `inventory.write`), cross-tenant `403` enforcement, and immutable Audit Log across every new route. Legacy `EL NAJAH SCHOOL` server remains 100% isolated and untouched.

## Consequences

- Delivers a unified, VIP-grade commercial platform for Algerian & global shops spanning bookstores, wholesale, installments, multi-branch inventory, mobile phone sales & repair workshops, restaurants, clothing, pastry, grocery, hardware, electronics, cosmetics, and arbitrary custom shops.
- Verified end-to-end via automated functional suites: **107/107 passing assertions** (32 Phase 1 + 18 Phase 2 + 57 Phase 3 v2), zero TypeScript errors, clean Vite production build, and HTTP 200 live preview.
