# ADR-016 — Local AI Company: Agent Control Plane Now, Model Runtime Later (Phase 8H)

**Status:** Accepted with phased scope (owner vision 2026-12-25; engineering
constraints assessed honestly — see Context)
**Date:** 2026-12-25

## Context

Owner vision: build a **local AI company** — many agents/skills (including the
ones already on his computer) that monitor platform development, discover
errors, and watch over smooth operation — hosted as the foundational base
**on the server** (Acer). Three hard constraints collide with the literal
vision today:

1. **Acer RAM budget**: 8GB total; Phase 7A budget already allocates
   PG16 512MB + App 768MB + Caddy 128MB + OS headroom for 15 pilot tenants.
   Several concurrent LLM agents (each loading a multi-GB model) do not fit.
2. **Standing guardrail**: `localOllamaAllowedNow: false` was set deliberately
   (same reason). Lifting it is an owner decision tied to un-deferring Acer.
3. **Skills on the owner's computer** are not reachable from this workspace;
   they can be registered later as skill packs once shared.

## Decision

**Phase 1 (now, in-platform): the company's operating system.**
A registry of 6 specialist agents with deterministic skills — no model runtime
required, fully testable today:

| Agent | Skill | Signals |
|---|---|---|
| Health Watcher | `platform_health` | open problem tickets, sync failures (24h), security events, failed notifications |
| Error Hunter | `error_discovery` | ticket evidence, failed ops with errors, security audit events |
| Ticket Triager | `ticket_triage` | open tickets summarized for the 8G assistant |
| Sync Guardian | `sync_guardian` | failed receipts, source distribution (web/desktop/mobile) |
| Growth Analyst | `growth_watch` | trials, suspended/past-due tenants, base counts |
| Improvement Scout | `improvement_mining` | suggestion tickets clustered for roadmap |

Cycles (`POST /api/ai-company/run`, HQ-only 403 otherwise) file **findings**
{agent, skill, severity info/warning/critical, bilingual title/detail,
entityRef, status workflow new→acknowledged→resolved/dismissed} — surfaced in
the Launch Center ops room where any finding converts to a support ticket in
one click. All cycles audited (`ai_company.cycle_run`).

**Phase 2 (deferred with Acer, owner-gated): the model runtime on the server.**
One small quantized model served as a single container (agents take turns —
no per-agent model loads), or the 8G `AI_SUPPORT_ENDPOINT` hosted LLM; the
agent registry/skills/findings UI stay identical. Requires: owner lifts the
Acer deferral + Ollama guardrail, RAM budget revision (e.g. model ≤3GB,
PG/App caps trimmed, pilot count adjusted), and skill packs from the owner's
machine registered as agent skill definitions.

## Consequences

- Verified by `scripts/verify-ai-company-8h.mjs` (33/33) in the **629/629**
  regression: registry seeding/idempotency, live signals→findings (seeded
  ticket + failed sync produced 8 findings incl. critical security path),
  HQ-only RBAC (401/403), finding workflow, audit trail.
- No PG schema change (v11, 41/38); agents/findings are store-level.
- The vision's destination is preserved — base on the server — but sequenced
  so the company is useful TODAY and the heavy runtime lands when hardware
  and deferral decisions allow.
