# ADR-006: Phase 5 — Operational Readiness, Notifications Hub, Official A4 SaaS Invoicing, Acer Diagnostics & AI Builder Track 2 Sandbox Governance

- **Status**: Accepted & Implemented
- **Date**: 2026-12-25
- **Branch**: `arena/11ebedc7-saas`

## Context
Following Phase 4 (`02e1eda`), EL GOLEA CLOUD and BizFlow VIP need operational and commercial launch readiness across four pillars before onboarding pilot schools, retail shops, and certified CPA firms:
1. **VIP Notifications & Operational Alerts Hub**: Proactive, tenant-scoped alerts synced from live inventory, phone repair workshops, overdue installments, trial expirations, and workflow executions, surfaced directly in the VIP Header bell.
2. **Official Printable A4 SaaS Subscription Invoicing**: Legally compliant SaaS subscription invoices supporting Algerian corporate tax metadata (NIF, RC, NIS, AI, 19% TVA) and global tax labels (`VAT`, `GST`, `Tax`) for international subscribers, with direct `window.print()` A4 styling.
3. **Acer 8GB Server Live Diagnostics, Pilot Readiness Checklist & Isolated SHA-256 Backup Snapshots**: Live telemetry (Node RSS/heap MB, 21 Drizzle/PG16 tables, 18 RLS policies, legacy school server isolation, local Ollama disabled), clickable 0–100% pilot onboarding score, and 1-click tenant-isolated SHA-256 JSON backup snapshot export.
4. **AI Builder Track 2 — Sandboxed Change Proposal & Human Approval Queue**: Governed Track 2 workflow where AI-generated feature requests are validated inside an isolated sandbox (`touchesProductionDbDirectly: false`) with automated safety checks (`schemaSafe`, `tenantIsolated`, `rbacVerified`, `sandboxDryRunPassed`) and require explicit human approval and immutable audit logging.

## Decisions
1. **Schema Expansion (v8 — 21 Tables, 18 RLS Policies)**:
   - Added `bizflow_notifications` (RLS policy `tenant_isolation_notifications`) and `ai_sandbox_proposals` (RLS policy `tenant_isolation_sandbox_proposals`) to `server/schema.pg.mjs`, `database/schema.sql`, and `server/pg-store.mjs`.
   - Added non-destructive v7->v8 additive hydration in `server/db.mjs` and seed records (`schemaVersion: 8`) in `server/seed.mjs`.
2. **Notification Deduplication & Multi-Tenant Isolation**:
   - `syncTenantOperationalNotifications` deduplicates by `(tenantId, dedupeKey)` and persists changes to store so "Mark all read" is never undone by subsequent `GET /api/notifications` or `GET /api/state` calls.
   - Cross-tenant notification mutations are strictly blocked (`403 Forbidden`).
3. **Tax-Ready Official A4 SaaS Invoices**:
   - `GET /api/billing/invoice/current` and `GET /api/billing/invoice/:id` enforce strict tenant ownership (`403` cross-tenant) and compute HT / tax / TTC consistently according to `tenant.countryCode` (`DZ -> TVA 19%` else `VAT/Tax`).
   - Added `SaasInvoiceModal.tsx` integrated inside `CloudBillingTenantsView.tsx` (per-row `A4` button + "My Official A4 Invoice" action).
4. **Acer Guardrails & Tenant-Isolated SHA-256 Backup Archives**:
   - `POST /api/platform/backup-snapshot` exports `scope: 'platform_full_hq'` only for HQ founders and `scope: 'tenant_isolated'` for tenant admins/owners, computing a canonical 64-char hex SHA-256 digest and proving zero cross-tenant leakage.
   - Live diagnostics verify `ramHeadroomSafe: true`, `legacySchoolServerIsolated: true`, and `localOllamaAllowedNow: false`.
5. **AI Builder Track 2 Sandbox Governance**:
   - New endpoints `GET/POST /api/ai-builder/sandbox/proposals` and `PATCH /api/ai-builder/sandbox/proposals/:id/review` enforce `app-ai-builder` entitlement (`403 appNotProvisioned`), RBAC (`viewer` `403`), cross-tenant isolation (`403`), and `touchesProductionDbDirectly: false`.
   - Added the 5th workspace tab (`حوكمة المسار 2 Sandbox`) in `AiBuilderStudioView.tsx`.

## Consequences & Verification
- All 5 automated verification suites pass **172 / 172** (`verify-phase1.mjs` 32/32, `verify-elgolea-cloud.mjs` 18/18, `verify-bizflow-commerce.mjs` 57/57, `verify-phase4-ai-builder.mjs` 39/39, `verify-phase5-ops-sandbox.mjs` 26/26).
- `npx tsc --noEmit` exits with 0 errors; `vite build` succeeds cleanly; `bash -n scripts/backup-offsite.sh scripts/acer-health-monitor.sh` passes.
