# Documentation Index — EL GOLEA CLOUD

| Directory | Contents |
|---|---|
| [`adr/`](./adr/) | Architecture Decision Records (this index below) |
| [`audits/`](./audits/) | Portfolio/system audits that shaped the roadmap |
| [`runbooks/`](./runbooks/) | Operational runbooks (field launch, go-live) |

Project roadmap lives at the repository root: [`ROADMAP.md`](../ROADMAP.md).
Contributor conventions: [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Architecture Decision Records

| ADR | Title | Date | Status |
|---|---|---|---|
| [ADR-001-architecture-and-multitenancy](./adr/ADR-001-architecture-and-multitenancy.md) | Architecture, Multi-Tenant Isolation & Phase 1 SaaS Foundation | — | — |
| [ADR-002-el-golea-cloud-architecture](./adr/ADR-002-el-golea-cloud-architecture.md) | EL GOLEA CLOUD Multi-Application Architecture, Drizzle/PostgreSQL RLS & Acer Hosting Guardrails | — | — |
| [ADR-003-bizflow-commercial-universal-commerce](./adr/ADR-003-bizflow-commercial-universal-commerce.md) | BizFlow Commercial Core & Universal Commerce / Shops Suite (Phase 3) | — | — |
| [ADR-004-phase3-v2-shops-installments-inventory-repairs](./adr/ADR-004-phase3-v2-shops-installments-inventory-repairs.md) | Phase 3 v2 Expansion — Bookstores, Wholesale, Installments, Advanced Inventory & Mobile Phones Sales/Repair | — | — |
| [ADR-005-phase4-ai-builder-custom-reports-workflows-templates](./adr/ADR-005-phase4-ai-builder-custom-reports-workflows-templates.md) | Phase 4 — AI Builder Track 1 Advanced (Custom Reports, Automated No-Code Workflows & 14 Vertical Templates) | — | — |
| [ADR-006-phase5-ops-billing-notifications-track2-sandbox](./adr/ADR-006-phase5-ops-billing-notifications-track2-sandbox.md) | Phase 5 — Operational Readiness, Notifications Hub, Official A4 SaaS Invoicing, Acer Diagnostics & AI Builder Track 2 Sandbox Governance | — | — |
| [ADR-007-phase7-launch-center](./adr/ADR-007-phase7-launch-center.md) | Phase 7 Wave 7A: Field Launch Center (Go-Live Readiness) | — | — |
| [ADR-008-notifications-gateway](./adr/ADR-008-notifications-gateway.md) | Phase 7 Wave 7C: Real WhatsApp/SMS Notification Gateway + Chargily-First Strategy | — | — |
| [ADR-009-pwa-offline-sync](./adr/ADR-009-pwa-offline-sync.md) | PWA Installable + Offline-First Sync (Phase 8A) | 2026-12-25 | — |
| [ADR-010-tauri-sqlite-desktop](./adr/ADR-010-tauri-sqlite-desktop.md) | Tauri Desktop Shell + SQLite Device DB (Phase 8B) | 2026-12-25 | — |
| [ADR-011-flutter-mobile](./adr/ADR-011-flutter-mobile.md) | Flutter Mobile Configured by Purchased Modules (Phase 8C) | 2026-12-25 | — |
| [ADR-012-offline-license-grace](./adr/ADR-012-offline-license-grace.md) | Offline License: 7-Day Grace Period (Phase 8D) | 2026-12-25 | — |
| [ADR-013-web-offline-ui-wiring](./adr/ADR-013-web-offline-ui-wiring.md) | Web UI Offline Queueing Wired to Live Handlers (Phase 8E) | 2026-12-25 | — |
| [ADR-014-tenant-branding](./adr/ADR-014-tenant-branding.md) | Tenant Branding: Own Logo / Name / Color per Customer (Phase 8F) | 2026-12-25 | — |
| [ADR-015-support-ai](./adr/ADR-015-support-ai.md) | Support AI Assistant + Human Ticket Escalation (Phase 8G) | 2026-12-25 | — |
| [ADR-016-ai-company](./adr/ADR-016-ai-company.md) | Local AI Company: Agent Control Plane Now, Model Runtime Later (Phase 8H) | 2026-12-25 | — |
| [ADR-017-cloud-ai-provider](./adr/ADR-017-cloud-ai-provider.md) | Cloud AI Provider Configured From HQ UI (Phase 8I) | 2026-12-25 | — |
| [ADR-018-finance-promotions-agents](./adr/ADR-018-finance-promotions-agents.md) | Finance Economist & Offers Agents + Percentage Pricing Model (Phase 8J) | 2026-12-25 | — |
| [ADR-019-customer-pricing-page](./adr/ADR-019-customer-pricing-page.md) | Customer Pricing Page: Product Catalog, Basic vs Premium (Phase 8K) | 2026-12-25 | — |
| [ADR-020-annual-checkout](./adr/ADR-020-annual-checkout.md) | Annual Billing (×10) + Pricing-Page Checkout Intents (Phase 8L) | 2026-12-25 | — |
| [ADR-021-uiux-standards](./adr/ADR-021-uiux-standards.md) | Internal UI/UX Standards (Phase 8M audit) | 2026-12-25 | — |
| [ADR-022-notify-providers](./adr/ADR-022-notify-providers.md) | Real Notification Providers configured from HQ UI (Phase 8N) | 2026-12-25 | — |
| [ADR-023-webhook-activation](./adr/ADR-023-webhook-activation.md) | Webhook activation parity (live-mode billing gap fix, Phase 8O) | 2026-12-25 | — |
| [ADR-024-developer-center](./adr/ADR-024-developer-center.md) | Developer Center (HQ observability plane, Phase 8P) | 2026-12-25 | — |
| [ADR-025-customer-portal](./adr/ADR-025-customer-portal.md) | Customer Portal (tenant self-service, Phase 8Q) | 2026-12-25 | — |
| [ADR-026-auto-parts-store](./adr/ADR-026-auto-parts-store.md) | Auto Parts & Machinery Store (Wave 8R) | 2026-12-25 | Accepted |
| [ADR-027-theme-modes](./adr/ADR-027-theme-modes.md) | Day/Light vs Night/Dark Interface Modes (Wave 8S) | 2026-12-25 | Accepted |
| [ADR-028-security-hardening](./adr/ADR-028-security-hardening.md) | Security Hardening (Wave 8T, response to external penetration review) | 2026-12-25 | Accepted |
| [ADR-029-architecture-hardening](./adr/ADR-029-architecture-hardening.md) | Architecture Hardening (Wave 8U, follow-up to external architecture review) | 2026-12-25 | Accepted |
| [ADR-030-security-followup](./adr/ADR-030-security-followup.md) | Security Follow-up (Wave 8V, disposition of the 2026-12-25 static audit) | 2026-12-25 | Accepted |
| [ADR-031-revenue-guard](./adr/ADR-031-revenue-guard.md) | Revenue Guard + Store Integrity (Wave 8W, disposition of the PC-copy audit) | 2026-12-25 | Accepted |
| [ADR-032-hardening-followup](./adr/ADR-032-hardening-followup.md) | Second Security Audit Hardening (Wave 8X, disposition of the 12-item audit) | 2026-12-25 | Accepted |
| [ADR-033-ai-engineering-center](./adr/ADR-033-ai-engineering-center.md) | AI Engineering Center (Wave 8Y: gathering the platform agents) | 2026-12-25 | Accepted |
| [ADR-034-dev-storefront](./adr/ADR-034-dev-storefront.md) | EL GOLEA DEV Storefront, Wave 9A (public catalog + trial licensing) | 2026-12-25 | Accepted |
| [ADR-035-liquid-glass-theme](./adr/ADR-035-liquid-glass-theme.md) | Liquid Glass Theme Layer (Wave 9A.1) | 2026-12-25 | Accepted |
| [ADR-036-customer-account](./adr/ADR-036-customer-account.md) | EL GOLEA DEV Customer Account (Wave 9B) | 2026-12-25 | Accepted |
| [ADR-037-owner-console](./adr/ADR-037-owner-console.md) | EL GOLEA DEV Owner Licensing Console (Wave 9C) | 2026-12-25 | Accepted |
| [ADR-038-desktop-activation](./adr/ADR-038-desktop-activation.md) | EL GOLEA DEV Desktop Activation + Installer Fingerprint (Wave 9D) | 2026-12-25 | Accepted |
| [ADR-039-chargily-purchases](./adr/ADR-039-chargily-purchases.md) | EL GOLEA DEV Chargily Program Purchases (Wave 9E) | 2026-12-25 | Accepted |
| [ADR-040-market-touches](./adr/ADR-040-market-touches.md) | EL GOLEA DEV Market Touches (Wave 9F) | 2026-12-25 | Accepted |
| [ADR-041-entitlement-hardening](./adr/ADR-041-entitlement-hardening.md) | Entitlement Hardening: Server-Derived Access, One Trial, Grace-Then-ReadOnly (Wave 10) | 2026-12-25 | Accepted |
| [ADR-042-post-audit-security-corrections](./adr/ADR-042-post-audit-security-corrections.md) | Post-Audit Security Corrections: Proxy-Header Trust, Stripe Scheme Downgrade, Caddy CSP Hash (Wave 10.1) | 2026-12-25 | Accepted |
| [ADR-043-index-split](./adr/ADR-043-index-split.md) | Split server/index.mjs into Route Modules (Wave 11) | 2026-12-25 | Accepted |
| [ADR-044-project-organization-quick-wins](./adr/ADR-044-project-organization-quick-wins.md) | Project Organization Quick Wins: Unified Verify Runner, Automated ZIP, Docs Layout (Wave 12A) | 2026-12-26 | Accepted |
| [ADR-045-server-module-grouping](./adr/ADR-045-server-module-grouping.md) | Server Module Grouping + Seed Split (Wave 12B) | 2026-12-26 | Accepted |
| [ADR-046-frontend-organization](./adr/ADR-046-frontend-organization.md) | Frontend Organization (Wave 12C) | 2026-12-26 | Accepted |
| [ADR-047-mega-view-split](./adr/ADR-047-mega-view-split.md) | Mega-View Internal Splits, Wave 13A | 2026-12-26 | Accepted |
| [ADR-048-mega-view-split-13b](./adr/ADR-048-mega-view-split-13b.md) | Mega-View Internal Splits, Wave 13B | 2026-12-26 | Accepted |
| [ADR-049-dual-interface-storefront](./adr/ADR-049-dual-interface-storefront.md) | Dual Interface: Public Storefront + Control Plane (Wave 14A) | 2026-12-26 | Accepted |
| [ADR-050-video-game-lounge](./adr/ADR-050-video-game-lounge.md) | Video Game Lounge Vertical — stations, live sessions, per-minute billing (Wave 15) | 2026-12-26 | Accepted |
| [ADR-051-gaming-agent-control](./adr/ADR-051-gaming-agent-control.md) | Gaming Station Agents — pairing tokens, heartbeat commands, remote power/lock (Wave 16) | 2026-12-26 | Accepted |
| [ADR-052-animated-storefront](./adr/ADR-052-animated-storefront.md) | Animated Storefront — cinematic Hero, autoplay showcase, real screenshots (Wave 14D) | 2026-12-27 | Accepted |

## Audits & runbooks

- [`audits/AUDIT-LEGACY-PORTFOLIO.md`](./audits/AUDIT-LEGACY-PORTFOLIO.md) — inventory of the eight legacy EL GOLEA DEV repos whose features Phase 6 repatriated.
- [`runbooks/PHASE7-LAUNCH-RUNBOOK.md`](./runbooks/PHASE7-LAUNCH-RUNBOOK.md) — field launch go-live runbook (pilot program, go/no-go checks).
