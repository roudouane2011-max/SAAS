# ADR-024 — Developer Center (HQ observability plane, Phase 8P)

**Status:** Accepted (owner chose «مركز التطوير أولاً» over customer-portal-first, 2026-12-25)
**Date:** 2026-12-25

## Context

The owner/developer's tools were scattered across the Launch Center mega-view
(go-live preflight, pilots, AI war-room, AI-provider panel, notification
providers, finance, sync status) with no single command surface, no provider
source matrix (which channels read from UI vs env vs sandbox?), and no way to
search the audit log beyond a 60-entry dump. The owner asked for his own
developer interface — «مركز التطوير» — distinct from the customer-facing one
(customer portal follows as Wave 8Q).

## Decision

New HQ-only tab `dev_center` («مركز التطوير», badge 8P) backed by
`server/devCenter.mjs` + three founder-guarded routes (401 unauth / 403 tenant):

- `GET /api/dev-center/overview` — system (schema v11 · 41 tables · 38 RLS,
  data mode, uptime, node, memory, census), **provider-source matrix**
  (Billing Chargily/Stripe live|sandbox + webhook-secret presence, Cloud AI
  provider/source/model, Email/SMS/WhatsApp provider+source — the same public,
  secret-safe getters the existing panels use), tenant census by
  plan/status, collection counts, sync matrix by source
  (web-pwa/tauri-sqlite/flutter/api + last 8 receipts), AI-company posture
  (8 agents, open findings by severity), and recent failures (non-success
  audits + notification failure counts).
- `GET /api/dev-center/audit` — explorer over the in-memory audit log
  (latest 400): free-text `q` (action/entity/summaries/user/entityId),
  exact `action`/`status`/`tenantId` filters, clamped pagination with total.
- `GET /api/dev-center/backup` — the full store as JSON with **every
  secret-looking field redacted** (`password`, `apiKey`, `pass`, `apiToken`,
  `authToken`, `token`, `secret` → `[REDACTED]` at any depth), downloaded as
  an attachment and itself audited (`dev.backup_downloaded`).

The Launch Center keeps its operational panels (nothing duplicated); the
Developer Center is the *observe/diagnose/command* plane. Its UI adds the
audit explorer, provider matrix, sync/device and error views, sanitized
backup download, and a confirmed demo-seed reset.

## Consequences

- One place to answer "is X configured, from where, and what failed lately?"
  before launch day — complementing (not replacing) Launch Center.
- Backup becomes safe to store/share for diagnostics (verified: secrets set
  seconds earlier do not survive; user passwords never included).
- Tenant sessions hitting the tab see a graceful locked card; the server
  guard is authoritative.
- Schema v11 unchanged (read-only aggregation + route-level guard).

## Verification

`scripts/verify-dev-center-8p.mjs` **48/48**: unit redaction of six planted
secrets, audit filter/pagination semantics, empty-store overview; API
401/403 on all three routes, overview shape (v11/41/38, sandbox sources,
sync matrix), explorer against real audited activity (Arabic free-text,
tenant isolation, pagination), backup attachment + hygiene (notify/AI
secrets and passwords absent, redaction markers present, download audited),
and frontend wiring. Full regression green.
