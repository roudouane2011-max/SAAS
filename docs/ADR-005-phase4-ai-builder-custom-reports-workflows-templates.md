# ADR-005: Phase 4 — AI Builder Track 1 Advanced (Custom Reports, Automated No-Code Workflows & 14 Vertical Templates)

- **Status**: Accepted & Implemented (Phase 4)
- **Date**: 2026-12-25
- **Context**: Following completion and merge of Phase 3 v2 (`944fd1b` / PR #2), the owner instructed **"اكمل"** to build **Phase 4 — التخصيص الذكي (`AI Builder Track 1` المتقدم: تقارير مخصصة، سير عمل آلي، وقوالب قطاعات موسّعة)** on top of **EL GOLEA CLOUD** while preserving all governance, tenant isolation, Acer 8GB RAM, and legacy school server isolation invariants.

## Decisions

1. **Deterministic Rule-Guided AI No-Code Blueprint Assistant (`server/aiBuilder.mjs` & `POST /api/ai-builder/generate-blueprint`)**:
   - Supports trilingual natural-language prompts (**Arabic**, **French**, **English**) and detects business vertical, cross-suite modules (`installments`, `schools`, `clinics`), custom fields, starter custom report, and starter automated workflow rule.
   - **Acer 8GB RAM Guardrail**: executes deterministically in `<5ms` with zero local Ollama OOM risk (local Ollama remains disabled by default on 8GB RAM).
   - **Track 2 Sandbox Governance**: AI never mutates production code or databases directly; blueprints are returned for explicit human review and applied via RBAC + RLS + Audit Log.

2. **Custom Reports Builder & Live Tenant-Isolated Execution (`bizflow_custom_reports`)**:
   - Supports **8 isolated datasets** (`sales`, `inventory`, `installments`, `repairs`, `crm`, `accounting`, `schools`, `clinics`), **7 grouping dimensions** (`none`, `category`, `vertical`, `paymentMethod`, `status`, `month`, `branch`), **5 metrics** (`sum_total`, `count`, `sum_profit`, `sum_remaining`, `sum_value`), and date ranges (`all`, `30d`, `90d`).
   - Full CRUD (`GET/POST/PATCH/DELETE /api/ai-builder/reports`), live ad-hoc preview (`POST /api/ai-builder/reports/preview`), live execution (`POST /api/ai-builder/reports/:id/run`), UTF-8 BOM CSV export (Arabic Excel ready), and A4 print view.
   - Strict tenant scoping + `403 appNotProvisioned` guard + `403` block for `viewer` attempting to create/edit reports (while permitting `viewer` to read & run reports via `reports.export`).

3. **Automated No-Code Workflows & Live Execution Engine (`bizflow_workflows`)**:
   - Supports **6 trigger events** (`low_stock_detected`, `installment_overdue`, `repair_ready_notify`, `new_vip_client`, `high_sale_margin`, `weekly_digest`) and **4 governed actions** (`create_concierge_task`, `create_operations_task`, `log_audit_alert`, `generate_executive_digest`).
   - Executing a workflow (`POST /api/ai-builder/workflows/:id/run`) evaluates live tenant-isolated records, creates real tenant-scoped VIP concierge tickets or operations tasks when conditions match, appends to bounded `executionLog`, and records an immutable audit event.

4. **14 Extended Vertical Smart Template Bundles (`POST /api/ai-builder/apply-template`)**:
   - Expanded `CommerceVerticalId` from **11 to 14 verticals** by adding:
     - `auto_parts` 🚗 (قطع غيار السيارات والميكانيك — OEM part ref, vehicle compatibility, workshop bay, starter catalog)
     - `pharmacy` 💊 (الصيدليات ومواد التجميل الصحي — DLC expiry date, lab name, health/pharma catalog)
     - `furniture_decor` 🛋️ (الأثاث والمفروشات والديكور — dimensions/material, delivery date, installment-ready showroom catalog)
   - 1-Click Bundle Apply updates tenant vertical, merges custom fields & modules, seeds starter SKUs, and creates starter custom report + automated workflow in one audited transaction.

5. **PostgreSQL 16 + Drizzle ORM & RLS Expansion (17 → 19 Tables, 14 → 16 RLS Policies)**:
   - Added `bizflow_custom_reports` and `bizflow_workflows` tables with `tenant_id` indexes, RLS enabled, and dedicated policies (`tenant_isolation_custom_reports`, `tenant_isolation_workflows`) in `server/schema.pg.mjs` and `database/schema.sql`.
   - Additive v6 → v7 migration in `server/db.mjs` preserves all existing tenant data without wiping.

6. **VIP Frontend Workspace (`src/components/AiBuilderStudioView.tsx`)**:
   - Added dedicated **`ai_builder`** navigation entry in `Sidebar.tsx`, `Header.tsx`, `App.tsx`, `i18n.ts`, and 1-click launch buttons from `MarketplacePortalView.tsx`.
   - Four integrated trilingual workspaces: AI Blueprint Assistant, Custom Reports Builder (live KPI table + CSV/A4), Automated Workflows (with live Run Now results), and 14 Extended Vertical Templates Library — plus graceful `403 appNotProvisioned` 1-click 14-day trial activation flow.

## Consequences

- Elevates **AI Builder** into a full flagship Track 1 No-Code customization studio directly usable by Algerian & global SMBs on **EL GOLEA CLOUD**.
- Verified end-to-end across **146/146 passing automated assertions** (32 Phase 1 + 18 Phase 2 + 57 Phase 3 v2 + 39 Phase 4), zero TypeScript errors, clean Vite production build, and live HTTP 200 preview.
