# ADR-001 — Architecture, Multi-Tenant Isolation & Phase 1 SaaS Foundation

## Status
Accepted & Implemented (Phase 1 — SaaS Foundation)

## Context
We are evolving **نُخبة الشاملة VIP** into **BizFlow VIP**, a production-ready Multi-Tenant Business Management & Multi-Industry SaaS Platform targeting Algeria first (DZD, Chargily Pay CIB/Edahabia, AR + FR + EN), then North Africa, then Global (EUR/USD, Stripe).

## Key Architectural Decisions
1. **Dual-Mode Modular Monolith**:
   - Clear separation between Security/Auth (`server/auth.mjs`), RBAC & Quotas (`server/rbac.mjs`), Audit Logging (`server/audit.mjs`), Persistence & Non-Destructive Migrations (`server/db.mjs`), Billing Gateways (`server/billing.mjs`), and HTTP Routing (`server/index.mjs`).
   - Works immediately in live preview with zero-config ACID local store and switches cleanly to PostgreSQL 16 / Supabase with strict Row-Level Security (`database/schema.sql`) + Docker Compose (`docker-compose.yml`) in production.
2. **Defense-in-Depth Multi-Tenant Isolation (3 Layers)**:
   - Layer 1: Server-side Tenant Guard (`extractAuthContext`) returns `403 Forbidden` on any cross-tenant `X-Organization-Id` header spoofing or cross-tenant `:id` mutation attempt.
   - Layer 2: Server-side RBAC Guard (`server/rbac.mjs`) enforces 6 roles (`owner`, `admin`, `accountant`, `sales`, `stock_mgr`, `viewer` + `founder`) and SaaS subscription quotas / read-only suspension policy.
   - Layer 3: PostgreSQL Row-Level Security (`current_org_id()`) & Immutable Per-Organization Audit Log (`server/audit.mjs`).
3. **Multi-Organization User Membership**:
   - `organization_members` allows a single user account to belong to multiple organizations with distinct roles in each, with a verified server-side Workspace Switcher.
4. **Trilingual (AR RTL / FR LTR / EN LTR) & Multi-Currency (DZD / EUR / USD)**:
   - Native Arabic RTL, French LTR (essential for Algerian enterprises & CPAs), and English LTR with live currency formatting across DZD, EUR, and USD.
5. **Non-Destructive Data Policy**:
   - All store upgrades use additive migrations (`schemaVersion: 3`) so existing tenants and records are never wiped without explicit backup and approval.
