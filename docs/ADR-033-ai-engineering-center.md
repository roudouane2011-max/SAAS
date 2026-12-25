# ADR-033 — AI Engineering Center (Wave 8Y: gathering the platform agents)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** owner request — "gather the agents we built and form an AI Engineering [department]". Scope confirmed with the owner: a dedicated HQ-only center + server improvements (per-agent enable/disable, optional scheduling, unified status), covering **all** AI systems in the platform.

## Context

The platform's agents were built across waves and lived in separate places:

- **8H AI Company** (`server/aiCompany.mjs`) — eight deterministic specialist agents (health-watcher, error-hunter, ticket-triager, sync-guardian, growth-analyst, improvement-scout, finance-economist, offers-promoter) running skills on demand and filing findings, managed inside the Launch Center.
- **8G Support AI** (`server/supportAi.mjs`) — knowledge-base answers + optional LLM mode, status invisible from any ops surface.
- **Phase 4 AI Builder** (`server/aiBuilder.mjs`) — per-tenant no-code blueprints/reports/workflows, counts invisible to HQ.
- **8I/8X LLM provider** (`server/aiProvider.mjs`) — configured in Launch Center; no at-a-glance posture.

There was no single place answering "what agents do I have, are they on, when did they last run, what did they find — and is the rest of my AI healthy?".

## Decision (Wave 8Y)

- **New HQ-only view `AI Engineering`** (`src/components/AiEngineeringView.tsx`, lazy chunk, Sidebar section "السحابة والدفع وإدارة الـ SaaS" next to Field Launch Center / Developer Center; server-enforced via the existing `requireAiCompanyHq` guard — founder tenant only, 403 otherwise, with a lock panel in the UI):
  - Header with scheduler state + last scheduled run, *Run all enabled* and refresh actions.
  - KPI strip: enabled/total agents, new findings, new critical findings, KB entries.
  - Agent cards (all 8): name/role/skills, enabled/paused badge, last run, last-run findings, unread findings, totals — with per-agent **Run** and **Pause/Resume** controls.
  - Findings panel with status filters and the existing ack/resolve/dismiss flow.
  - Panels for Support AI (KB size, ticket counts, answer mode), AI Builder (platform counts of reports/workflows/sandbox proposals), and the LLM provider (configured?, provider/model/endpoint **host**, masked key hint — never the secret).
- **Unified status endpoint** `GET /api/ai-engineering/status` (HQ-only): aggregates agents (with per-agent `findingsNew`), findings summary, support-AI counts, AI Builder counts, provider posture (masked, via `getPublicAiProviderConfig` + host extraction), and scheduler state. Counts and masked state only — no tenant payloads, no secrets.
- **Per-agent enablement** (`server/aiCompany.mjs`): records gain `enabled` (backfilled `true` for pre-8Y agents) and `lastFindingsCount`. `setAgentEnabled` + `PATCH /api/ai-company/agents/:id` (audited `ai_company.agent_toggled`). Cycle-all and scheduled runs **skip paused agents and report them** (`skippedDisabled` in the run response); an explicit single-agent run still executes (operator intent) — documented in the UI.
- **Optional scheduler**: `AI_COMPANY_SCHEDULE_MINUTES` (0/unset = off, clamped 1–1440) starts a periodic enabled-agents cycle at boot (`startAiCompanyScheduler`). Ticks run through the same serialized mutation queue as HTTP handlers (`enqueueBackgroundMutation`), stamp `aiCompanyMeta` (last run time/agents/skipped), and audit as `ai_company.scheduled_run` from the system user. Off by default — auto-running reviewers is an operator choice, never a silent default.
- Launch Center keeps its agent section (unchanged); AI Engineering is the department-level control room above it, not a replacement.

## Verification

`scripts/verify-ai-engineering-8y.mjs` — **60/60**: static wiring (view/nav/API/routes/scheduler docs); unit checks of enablement backfill, skip logic (cycle-all 7 + `skippedDisabled`, explicit run 1), scheduled-cycle meta-stamping, schedule-config parsing/clamping, KB size; live dev-server scenario (:3115) proving the unified payload shape (8 agents, panels populated), tenant-user 403s on status + toggle, pause → run-all skips live (`agentsRun=7`) → explicit run works → resume, provider save → status shows masked hint + endpoint host with the raw key absent from both the payload **and** `store.json` (8X encryption), and audit-trail recording. Full regression: **1352 assertions across 36 suites, all green**; `tsc` + production build clean (AiEngineeringView is its own lazy chunk).

## Consequences / accepted residuals

- Agents remain deterministic skill-runners (2016…2026 design from 8H): the LLM enrichment path (8I ticket triage) is unchanged and still additive. A true multi-agent LLM org (agents calling tools, negotiating, executing changes) remains future work behind the same registry — the center is built so it would not need to move.
- Per-tenant agents ("your AI engineering team inside your business") were explicitly **deferred** by owner choice (HQ now, tenants later): the registry is per-platform today; scoping agents per-tenant is the natural follow-up if/when a second customer makes it worth it (#14 ordering still governs).
- The scheduler is in-process (single-node store): it does not survive independently of the server process and is not a distributed cron — consistent with the current `store.json` runtime bounds.
- Unchanged honest bounds: runtime store is still `data/store.json` (PostgreSQL mirror only, #14); empty-database PostgreSQL execution unverified here.
