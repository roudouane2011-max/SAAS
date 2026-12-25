# ADR-002 — EL GOLEA CLOUD Multi-Application Architecture, Drizzle/PostgreSQL RLS & Acer Hosting Guardrails

## Status
Accepted & Adopted (Owner Approved — Evolution of BizFlow VIP into EL GOLEA CLOUD Platform)

## Context
We adopted **EL GOLEA CLOUD — Project Charter V1.0** as the overarching commercial & technical architecture for the El Goléa / Ghardaïa SaaS platform while preserving 100% of the tested Phase 1 SaaS Foundation, VIP UI modules, and existing tenant data in `/home/user/SAAS`.

## Key Decisions
1. **Brand & Product Hierarchy (No Rewrite Waste)**:
   - **Parent Platform**: **EL GOLEA CLOUD** (`Central Control Plane` + `App Marketplace` + `Identity/JWT SSO` + `RBAC` + `Billing & Trials`).
   - **First Commercial Product**: **BizFlow** (ERP, CRM, Accounting/TVA/G50, Budgets, Fixed Assets, Branches & RBAC, Chargily Pay CIB/Edahabia + Stripe).
   - **Additional Marketplace Applications**: **School SaaS**, **POS SaaS**, **Booking SaaS**, and **AI Builder (No-Code Track 1 live now; Sandboxed Code Gen Track 2 human-governed)**.
   - **Legacy Isolation Rule**: Existing `EL NAJAH SCHOOL` server remains 100% isolated and untouched with zero data migration risk.

2. **Lightweight Stack Selected for 8GB RAM / 128GB SSD Acer Server**:
   - Keep `React + TypeScript + Vite + Tailwind CSS` + `Node.js / Express Modular` + `Drizzle ORM + node-postgres (PostgreSQL 16)` instead of running heavy Next.js SSR instances across every container.
   - Dual-mode persistence: live preview & local zero-config runs on ACID local store, while setting `DATABASE_URL` activates live PostgreSQL 16 + Drizzle ORM + `SET LOCAL app.current_org_id` Row-Level Security (RLS) seamlessly.

3. **Two-Level Tenant & App Entitlement Isolation**:
   - Organization-level server-side guard (`X-Organization-Id` + `403 Forbidden` on spoofing / cross-tenant `:id` mutation) + PostgreSQL RLS (`database/schema.sql`, 9 RLS-protected tables).
   - Application-level entitlement guard (`tenant_app_subscriptions` + `assertAppProvisioned`): vertical write routes require an active provisioned app entitlement; customers can activate isolated 14-day trials in 1 click from the Marketplace.

4. **Algeria First, Global Ready**:
   - Native trilingual (`AR RTL / FR LTR / EN LTR`), multi-currency (`DZD / EUR / USD`), Algerian legal IDs (`NIF / RC / NIS / AI / TVA`), Chargily Pay v2 (CIB / Edahabia) & Stripe, PLUS configurable `countryCode` (`DZ / MA / TN / FR / AE / US`), `timezone`, and `taxLabel` so business logic is never locked to Algeria alone.

5. **Acer Server Hosting & Operational Guardrails**:
   - Lightweight Docker Compose (`db` max 256MB shared_buffers, `app` non-root Alpine image, `caddy` reverse proxy supporting `*.elgoleacloud.dz` + Tailscale remote management).
   - **No local Ollama on 8GB RAM**: explicitly disabled by default (`OLLAMA_ENABLED=false`) to prevent OOM crashes; use Cloud AI APIs until RAM is upgraded to 16–32GB.
   - Encrypted offsite backups (`scripts/backup-offsite.sh`) and proactive resource monitoring (`scripts/acer-health-monitor.sh`).
